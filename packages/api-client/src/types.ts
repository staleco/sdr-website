export interface ApiDataEnvelope<T> {
  data: T;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
}

export interface ApiErrorEnvelope {
  error: ApiErrorDetail;
}

export type BffServiceName = "sdr-dashboard-bff" | "sdr-admin-bff";

export interface HealthResponse {
  status: "ok";
  service: BffServiceName;
}

export type AccountStatus = "waitlisted" | "active" | "inactive" | "suspended";
export type ApiKeyScope = "cli:read" | "api:read" | "mcp:connect";
export type ApiKeyExpiration = "30d" | "90d" | "180d" | "366d" | "never";
export type ApiKeyStatus = "active" | "revoked" | "expired";
export type UsageWindowParam = "24h" | "7d" | "30d";

export interface AccountLimits {
  maxActiveKeys: number;
  requestsPerDay: number;
}

export interface AccountMembership {
  status: AccountStatus;
  tier: string;
  limits: AccountLimits;
}

export interface AccountSessionResponse {
  userId: string;
  account?: AccountMembership;
}

export interface AdminSessionResponse {
  userId: string;
  role: "admin";
}

export interface ApiKeySummary {
  id: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  status: ApiKeyStatus;
}

export interface ApiKeyInventoryResponse {
  keys: ApiKeySummary[];
  limits: {
    maxActiveKeys: number;
    defaultExpiration: ApiKeyExpiration;
  };
}

export interface CreateApiKeyRequest {
  name: string;
  scopes: ApiKeyScope[];
  expiration: ApiKeyExpiration;
}

export interface CreateApiKeyResponse {
  key: ApiKeySummary;
  secret: string;
}

export interface UsageBucket {
  label: string;
  cli: number;
  mcp: number;
  http: number;
}

export interface KeyUsageSummary {
  id: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  status: ApiKeyStatus;
  requests: number;
}

export interface UsageTelemetryResponse {
  window: UsageWindowParam;
  quota: {
    used: number;
    limit: number;
    resetsAt: string;
  };
  totals: {
    requests: number;
    cli: number;
    mcp: number;
    http: number;
    rateLimited: number;
    authErrors: number;
    successRate: number | null;
    latencyMs: { median: number; p95: number } | null;
  };
  series: UsageBucket[];
  byKey: KeyUsageSummary[];
}

export type QuickConnectMethod = "cli" | "mcp";

export type DashboardAnalyticsEvent =
  | { name: "quick_connect_viewed"; occurredAt: string }
  | { name: "quick_connect_selected"; method: QuickConnectMethod; occurredAt: string }
  | { name: "experiment_exposed"; experiment: string; variant: string; occurredAt: string };
