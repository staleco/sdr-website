import type {
  AccountMembership,
  ApiKeyExpiration,
  ApiKeyInventoryResponse,
  ApiKeyStatus,
  CreateApiKeyResponse,
  UsageTelemetryResponse,
} from "@staleco/sdr-api-client";
import type { CreatedKey, Expiration, InventoryRow, KeySnapshot } from "../keys/model";
import type { OverviewSnapshot } from "../overview/snapshot";
import type { Workspace } from "../settings/workspace";
import {
  type Range,
  type UsageRow,
  type UsageSnapshot,
  type UsageWindow,
  percentage,
} from "../usage/model";

const DAY_MS = 86_400_000;
const EXPIRING_SOON_DAYS = 14;
const QUICK_CONNECT_PLACEHOLDER = "${SDR_API_KEY}";
const QUICK_CONNECT_ENDPOINT = "https://mcp.sdr.staleco.dev";

const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const SCOPE_OPTIONS: KeySnapshot["scopes"] = [
  { value: "cli:read", description: "Read System Design Records from the SDR CLI." },
  { value: "api:read", description: "Query System Design Records via the HTTP API." },
  { value: "mcp:connect", description: "Connect AI coding agents to the SDR MCP server." },
];

const EXPIRATION_DAYS: { value: ApiKeyExpiration; label: string; days?: number }[] = [
  { value: "30d", label: "30 days", days: 30 },
  { value: "90d", label: "90 days", days: 90 },
  { value: "180d", label: "180 days", days: 180 },
  { value: "366d", label: "366 days", days: 366 },
  { value: "never", label: "Never" },
];

const QUICK_CONNECT: KeySnapshot["connect"] = {
  command: `sdr auth login --token ${QUICK_CONNECT_PLACEHOLDER}`,
  configuration: `{\n  "url": "${QUICK_CONNECT_ENDPOINT}",\n  "headers": { "Authorization": "Bearer ${QUICK_CONNECT_PLACEHOLDER}" }\n}`,
  compactConfiguration: `{\n  "url": "${QUICK_CONNECT_ENDPOINT}",\n  "headers": { "Authorization":\n    "Bearer ${QUICK_CONNECT_PLACEHOLDER}" }\n}`,
};

const KEY_POLICY = "Raw secrets are displayed once at creation and stored only as SHA-256 hashes.";
const USAGE_TONES = ["mint", "pink", "gold", "neutral"] as const;

function formatUtcDate(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? DATE_FORMATTER.format(ms) : "—";
}

function formatLastUsed(iso: string | null, nowMs: number): string {
  if (!iso) return "Never";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  const diffMs = Math.max(0, nowMs - ms);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatUtcDate(iso);
}

function formatStatusExpiry(
  expiresAt: string | null,
  status: ApiKeyStatus,
  nowMs: number,
): { expires: string; expiring: boolean } {
  if (status === "revoked") return { expires: "Revoked", expiring: false };
  if (status === "expired") {
    return {
      expires: expiresAt ? `Expired ${formatUtcDate(expiresAt)}` : "Expired",
      expiring: false,
    };
  }
  if (!expiresAt) return { expires: "Never", expiring: false };
  const ms = Date.parse(expiresAt);
  if (!Number.isFinite(ms)) return { expires: "—", expiring: false };
  const daysLeft = Math.max(0, Math.ceil((ms - nowMs) / DAY_MS));
  return { expires: `${daysLeft}d left`, expiring: daysLeft <= EXPIRING_SOON_DAYS };
}

function buildExpirations(nowMs: number): [Expiration, ...Expiration[]] {
  const [first, ...rest] = EXPIRATION_DAYS.map((entry) => ({
    value: entry.value,
    label: entry.label,
    preview: entry.days
      ? formatUtcDate(new Date(nowMs + entry.days * DAY_MS).toISOString())
      : "No expiration",
  }));
  if (!first) throw new Error("Missing expiration configuration");
  return [first, ...rest];
}

export function toWorkspace(account?: AccountMembership): Workspace | undefined {
  if (!account) return undefined;
  if (account.status !== "active") return { status: account.status };
  return {
    status: "active",
    tier: account.tier,
    dailyQuota: account.limits.requestsPerDay,
    maxKeys: account.limits.maxActiveKeys,
  };
}

export function toKeySnapshot(inventory: ApiKeyInventoryResponse, nowMs = Date.now()): KeySnapshot {
  const rows: InventoryRow[] = inventory.keys.map((key) => {
    const expiry = formatStatusExpiry(key.expiresAt, key.status, nowMs);
    return {
      id: key.id,
      name: key.name,
      masked: key.prefix,
      scopes: [...key.scopes],
      created: formatUtcDate(key.createdAt),
      lastUsed: formatLastUsed(key.lastUsedAt, nowMs),
      expires: expiry.expires,
      expiring: expiry.expiring || undefined,
      ended: key.status === "active" ? undefined : key.status,
    };
  });

  return {
    rows,
    limit: inventory.limits.maxActiveKeys,
    defaultExpiry: inventory.limits.defaultExpiration,
    expirations: buildExpirations(nowMs),
    scopes: SCOPE_OPTIONS,
    securityNote: KEY_POLICY,
    connect: QUICK_CONNECT,
  };
}

export function toCreatedKey(created: CreateApiKeyResponse): CreatedKey {
  return {
    secret: created.secret,
    key: {
      name: created.key.name,
      scopes: [...created.key.scopes],
      masked: created.key.prefix,
      expires: created.key.expiresAt
        ? `Expires ${formatUtcDate(created.key.expiresAt)}`
        : "Never expires",
    },
  };
}

function emptyUsageWindow(): UsageWindow {
  return {
    successRate: null,
    latency: null,
    rateLimited: 0,
    authErrors: 0,
    points: [],
    maximum: 100,
    rows: [],
  };
}

function mapUsageWindow(telemetry: UsageTelemetryResponse, nowMs: number): UsageWindow {
  const points = telemetry.series.map(({ label, cli, mcp, http }) => ({
    label,
    values: { CLI: cli, MCP: mcp, HTTP: http },
  }));
  const peak = points.reduce(
    (max, { values }) => Math.max(max, values.CLI + values.MCP + values.HTTP),
    0,
  );
  const rows: UsageRow[] = telemetry.byKey.map((key, index) => {
    const expiry = formatStatusExpiry(key.expiresAt, key.status, nowMs);
    return {
      id: key.id,
      name: key.name,
      masked: key.prefix,
      scopes: [...key.scopes],
      lastUsed: formatLastUsed(key.lastUsedAt, nowMs),
      expires: expiry.expires,
      expiring: expiry.expiring || undefined,
      ended: key.status === "active" ? undefined : key.status,
      requests: key.requests,
      tone: USAGE_TONES[index] ?? "neutral",
    };
  });

  return {
    points,
    maximum: peak > 0 ? peak : 100,
    latency: telemetry.totals.latencyMs,
    successRate: telemetry.totals.successRate,
    rateLimited: telemetry.totals.rateLimited,
    authErrors: telemetry.totals.authErrors,
    rows,
  };
}

function windowToRange(window: UsageTelemetryResponse["window"]): Range {
  if (window === "24h") return "24H";
  if (window === "7d") return "7D";
  return "30D";
}

export function toUsageSnapshot(
  telemetry: UsageTelemetryResponse,
  options: { firstKey?: boolean; displayRange?: Range; nowMs?: number } = {},
): UsageSnapshot {
  const nowMs = options.nowMs ?? Date.now();
  const activeRange = options.displayRange ?? windowToRange(telemetry.window);
  const mapped = mapUsageWindow(telemetry, nowMs);
  const { totals, quota } = telemetry;

  return {
    quota: {
      used: quota.used,
      limit: quota.limit,
      reset: formatUtcDate(quota.resetsAt),
      surfaces: { CLI: totals.cli, MCP: totals.mcp, HTTP: totals.http },
    },
    firstKey: options.firstKey ?? false,
    windows: {
      "24H": activeRange === "24H" ? mapped : emptyUsageWindow(),
      "7D": activeRange === "7D" ? mapped : emptyUsageWindow(),
      "30D": activeRange === "30D" ? mapped : emptyUsageWindow(),
    },
  };
}

export function toOverviewSnapshot(
  inventory: ApiKeyInventoryResponse,
  baselineUsage: UsageTelemetryResponse,
  options: {
    workspaceLabel?: string;
    selectedUsage?: UsageTelemetryResponse;
    displayRange?: Range;
    nowMs?: number;
  } = {},
): OverviewSnapshot {
  const nowMs = options.nowMs ?? Date.now();
  const keySnapshot = toKeySnapshot(inventory, nowMs);
  const activeKeys = keySnapshot.rows.filter((row) => !row.ended);
  const baselineWindow = mapUsageWindow(baselineUsage, nowMs);
  const volumeSource = options.selectedUsage ?? baselineUsage;
  const volumeWindow =
    volumeSource === baselineUsage ? baselineWindow : mapUsageWindow(volumeSource, nowMs);
  const selectedRange = options.displayRange ?? windowToRange(volumeSource.window);
  const toVolume = (win: UsageWindow) => ({
    points: win.points,
    compact: win.points.slice(-7),
    maximum: win.maximum,
  });
  const baselineSeries = toVolume(baselineWindow);
  const selectedSeries = toVolume(volumeWindow);
  const totalRequests = baselineUsage.totals.requests;

  return {
    workspace: options.workspaceLabel ?? "Personal workspace",
    keys: activeKeys,
    keyLimit: inventory.limits.maxActiveKeys,
    keyPolicy: KEY_POLICY,
    quota: {
      used: baselineUsage.quota.used,
      limit: baselineUsage.quota.limit,
      reset: formatUtcDate(baselineUsage.quota.resetsAt),
    },
    surfaces: {
      CLI: percentage(baselineUsage.totals.cli, totalRequests),
      MCP: percentage(baselineUsage.totals.mcp, totalRequests),
      HTTP: percentage(baselineUsage.totals.http, totalRequests),
    },
    requests: totalRequests,
    successRate: baselineUsage.totals.successRate,
    latency: baselineUsage.totals.latencyMs,
    volume: {
      "24H": selectedRange === "24H" ? selectedSeries : { points: [], compact: [], maximum: 100 },
      "7D": selectedRange === "7D" ? selectedSeries : { points: [], compact: [], maximum: 100 },
      "30D": selectedRange === "30D" ? selectedSeries : baselineSeries,
    },
    connect: QUICK_CONNECT,
  };
}
