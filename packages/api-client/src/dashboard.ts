import type {
  AccountLimits,
  AccountMembership,
  AccountSessionResponse,
  AccountStatus,
  ApiKeyExpiration,
  ApiKeyInventoryResponse,
  ApiKeyScope,
  ApiKeyStatus,
  ApiKeySummary,
  CreateApiKeyRequest,
  CreateApiKeyResponse,
  DashboardAnalyticsEvent,
  KeyUsageSummary,
  UsageBucket,
  UsageTelemetryResponse,
  UsageWindowParam,
} from "./types";

export const API_KEY_SCOPES: readonly ApiKeyScope[] = ["cli:read", "api:read", "mcp:connect"];
export const API_KEY_EXPIRATIONS: readonly ApiKeyExpiration[] = [
  "30d",
  "90d",
  "180d",
  "366d",
  "never",
];
export const USAGE_WINDOWS: readonly UsageWindowParam[] = ["24h", "7d", "30d"];
export const ACCOUNT_STATUSES: readonly AccountStatus[] = [
  "waitlisted",
  "active",
  "inactive",
  "suspended",
];
export const API_KEY_STATUSES: readonly ApiKeyStatus[] = ["active", "revoked", "expired"];
export const DASHBOARD_EXPERIMENTS: Record<string, readonly string[]> = {
  quick_connect_order: ["cli_first", "mcp_first"],
};

const ISO_UTC_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

const MAX_KEYS_IN_RESPONSE = 100;
const MAX_USAGE_SERIES = 31;

function isRecord(value: unknown, exactKeys?: number): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return exactKeys === undefined || Object.keys(value).length === exactKeys;
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isBoundedText(value: unknown, min: number, max: number): value is string {
  return (
    typeof value === "string" &&
    value.length >= min &&
    value.length <= max &&
    !/[\r\n\0]/.test(value)
  );
}

export function isValidKeyId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
}

export function isApiKeyScope(value: unknown): value is ApiKeyScope {
  return typeof value === "string" && (API_KEY_SCOPES as readonly string[]).includes(value);
}

export function isApiKeyExpiration(value: unknown): value is ApiKeyExpiration {
  return typeof value === "string" && (API_KEY_EXPIRATIONS as readonly string[]).includes(value);
}

export function isUsageWindow(value: unknown): value is UsageWindowParam {
  return typeof value === "string" && (USAGE_WINDOWS as readonly string[]).includes(value);
}

export function isAccountStatus(value: unknown): value is AccountStatus {
  return typeof value === "string" && (ACCOUNT_STATUSES as readonly string[]).includes(value);
}

export function isApiKeyStatus(value: unknown): value is ApiKeyStatus {
  return typeof value === "string" && (API_KEY_STATUSES as readonly string[]).includes(value);
}

function isScopeList(value: unknown): value is ApiKeyScope[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > API_KEY_SCOPES.length) {
    return false;
  }
  const seen = new Set<string>();
  for (const item of value) {
    if (!isApiKeyScope(item) || seen.has(item)) return false;
    seen.add(item);
  }
  return true;
}

export function isAccountLimits(value: unknown): value is AccountLimits {
  return (
    isRecord(value, 2) &&
    isNonNegativeInt(value.maxActiveKeys) &&
    isNonNegativeInt(value.requestsPerDay)
  );
}

export function isAccountMembership(value: unknown): value is AccountMembership {
  return (
    isRecord(value, 3) &&
    isAccountStatus(value.status) &&
    isBoundedText(value.tier, 1, 32) &&
    isAccountLimits(value.limits)
  );
}

export function isAccountSessionResponse(value: unknown): value is AccountSessionResponse {
  if (!isRecord(value) || !isBoundedText(value.userId, 1, 128)) return false;
  const keys = Object.keys(value);
  if (keys.length === 1) return true;
  return keys.length === 2 && "account" in value && isAccountMembership(value.account);
}

export function isCreateApiKeyRequest(value: unknown): value is CreateApiKeyRequest {
  return (
    isRecord(value, 3) &&
    isBoundedText(value.name, 1, 64) &&
    value.name.trim().length >= 1 &&
    isScopeList(value.scopes) &&
    isApiKeyExpiration(value.expiration)
  );
}

export function isApiKeySummary(value: unknown): value is ApiKeySummary {
  return (
    isRecord(value, 8) &&
    isValidKeyId(value.id) &&
    isBoundedText(value.name, 1, 64) &&
    isBoundedText(value.prefix, 4, 32) &&
    !/\s/.test(value.prefix) &&
    isScopeList(value.scopes) &&
    isBoundedText(value.createdAt, 1, 64) &&
    (value.lastUsedAt === null || isBoundedText(value.lastUsedAt, 1, 64)) &&
    (value.expiresAt === null || isBoundedText(value.expiresAt, 1, 64)) &&
    isApiKeyStatus(value.status)
  );
}

export function isApiKeyInventoryResponse(value: unknown): value is ApiKeyInventoryResponse {
  return (
    isRecord(value, 2) &&
    Array.isArray(value.keys) &&
    value.keys.length <= MAX_KEYS_IN_RESPONSE &&
    value.keys.every(isApiKeySummary) &&
    isRecord(value.limits, 2) &&
    isNonNegativeInt(value.limits.maxActiveKeys) &&
    isApiKeyExpiration(value.limits.defaultExpiration)
  );
}

export function isCreateApiKeyResponse(value: unknown): value is CreateApiKeyResponse {
  return (
    isRecord(value, 2) &&
    isApiKeySummary(value.key) &&
    typeof value.secret === "string" &&
    /^\S{16,256}$/.test(value.secret)
  );
}

function isUsageBucket(value: unknown): value is UsageBucket {
  return (
    isRecord(value, 4) &&
    isBoundedText(value.label, 1, 32) &&
    isNonNegativeInt(value.cli) &&
    isNonNegativeInt(value.mcp) &&
    isNonNegativeInt(value.http)
  );
}

function isKeyUsageSummary(value: unknown): value is KeyUsageSummary {
  return (
    isRecord(value, 8) &&
    isValidKeyId(value.id) &&
    isBoundedText(value.name, 1, 64) &&
    isBoundedText(value.prefix, 4, 32) &&
    !/\s/.test(value.prefix) &&
    isScopeList(value.scopes) &&
    (value.lastUsedAt === null || isBoundedText(value.lastUsedAt, 1, 64)) &&
    (value.expiresAt === null || isBoundedText(value.expiresAt, 1, 64)) &&
    isApiKeyStatus(value.status) &&
    isNonNegativeInt(value.requests)
  );
}

function isLatencySummary(value: unknown): value is { median: number; p95: number } {
  return (
    isRecord(value, 2) &&
    typeof value.median === "number" &&
    Number.isFinite(value.median) &&
    value.median >= 0 &&
    typeof value.p95 === "number" &&
    Number.isFinite(value.p95) &&
    value.p95 >= 0
  );
}

function isUsageTotals(value: unknown): value is UsageTelemetryResponse["totals"] {
  return (
    isRecord(value, 8) &&
    isNonNegativeInt(value.requests) &&
    isNonNegativeInt(value.cli) &&
    isNonNegativeInt(value.mcp) &&
    isNonNegativeInt(value.http) &&
    isNonNegativeInt(value.rateLimited) &&
    isNonNegativeInt(value.authErrors) &&
    (value.successRate === null ||
      (typeof value.successRate === "number" &&
        Number.isFinite(value.successRate) &&
        value.successRate >= 0 &&
        value.successRate <= 100)) &&
    (value.latencyMs === null || isLatencySummary(value.latencyMs))
  );
}

export function isUsageTelemetryResponse(value: unknown): value is UsageTelemetryResponse {
  return (
    isRecord(value, 5) &&
    isUsageWindow(value.window) &&
    isRecord(value.quota, 3) &&
    isNonNegativeInt(value.quota.used) &&
    isNonNegativeInt(value.quota.limit) &&
    isBoundedText(value.quota.resetsAt, 1, 64) &&
    isUsageTotals(value.totals) &&
    Array.isArray(value.series) &&
    value.series.length <= MAX_USAGE_SERIES &&
    value.series.every(isUsageBucket) &&
    Array.isArray(value.byKey) &&
    value.byKey.length <= MAX_KEYS_IN_RESPONSE &&
    value.byKey.every(isKeyUsageSummary)
  );
}

export function isDashboardAnalyticsEvent(value: unknown): value is DashboardAnalyticsEvent {
  if (!isRecord(value)) return false;
  if (typeof value.occurredAt !== "string" || !ISO_UTC_TIMESTAMP.test(value.occurredAt)) {
    return false;
  }
  if (value.name === "quick_connect_viewed") {
    return Object.keys(value).length === 2;
  }
  if (value.name === "quick_connect_selected") {
    return Object.keys(value).length === 3 && (value.method === "cli" || value.method === "mcp");
  }
  if (value.name === "experiment_exposed") {
    if (Object.keys(value).length !== 4) return false;
    if (typeof value.experiment !== "string" || typeof value.variant !== "string") return false;
    const allowed = Object.hasOwn(DASHBOARD_EXPERIMENTS, value.experiment)
      ? DASHBOARD_EXPERIMENTS[value.experiment]
      : undefined;
    return !!allowed && allowed.includes(value.variant);
  }
  return false;
}
