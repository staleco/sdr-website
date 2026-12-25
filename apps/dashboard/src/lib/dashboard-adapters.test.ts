import type {
  ApiKeyInventoryResponse,
  CreateApiKeyResponse,
  UsageTelemetryResponse,
} from "@staleco/sdr-api-client";
import { describe, expect, it } from "vitest";
import {
  toCreatedKey,
  toKeySnapshot,
  toOverviewSnapshot,
  toUsageSnapshot,
  toWorkspace,
} from "./dashboard-adapters";

const nowMs = Date.parse("2026-12-24T12:00:00Z");

const inventory: ApiKeyInventoryResponse = {
  keys: [
    {
      id: "k_active",
      name: "macbook-cli",
      prefix: "sdr_test_····4f9a",
      scopes: ["cli:read", "api:read"],
      createdAt: "2026-12-20T00:00:00Z",
      lastUsedAt: "2026-12-24T11:45:00Z",
      expiresAt: "2027-01-03T12:00:00Z",
      status: "active",
    },
    {
      id: "k_revoked",
      name: "old-laptop",
      prefix: "sdr_test_····8a10",
      scopes: ["cli:read"],
      createdAt: "2026-10-01T00:00:00Z",
      lastUsedAt: null,
      expiresAt: null,
      status: "revoked",
    },
  ],
  limits: { maxActiveKeys: 5, defaultExpiration: "30d" },
};

const usage: UsageTelemetryResponse = {
  window: "30d",
  quota: { used: 420, limit: 1000, resetsAt: "2026-12-25T00:00:00Z" },
  totals: {
    requests: 100,
    cli: 55,
    mcp: 35,
    http: 10,
    rateLimited: 1,
    authErrors: 0,
    successRate: 99,
    latencyMs: { median: 4, p95: 12 },
  },
  series: [{ label: "Today", cli: 55, mcp: 35, http: 10 }],
  byKey: [
    {
      id: "k_active",
      name: "macbook-cli",
      prefix: "sdr_test_····4f9a",
      scopes: ["cli:read", "api:read"],
      lastUsedAt: "2026-12-24T11:45:00Z",
      expiresAt: "2027-01-03T12:00:00Z",
      status: "active",
      requests: 100,
    },
  ],
};

describe("dashboard adapters", () => {
  it("maps masked key inventory, expiring warnings, and ended states", () => {
    const snapshot = toKeySnapshot(inventory, nowMs);
    expect(snapshot.limit).toBe(5);
    expect(snapshot.defaultExpiry).toBe("30d");
    expect(snapshot.rows).toEqual([
      expect.objectContaining({
        id: "k_active",
        masked: "sdr_test_····4f9a",
        lastUsed: "15m ago",
        expires: "10d left",
        expiring: true,
        ended: undefined,
      }),
      expect.objectContaining({
        id: "k_revoked",
        lastUsed: "Never",
        expires: "Revoked",
        ended: "revoked",
      }),
    ]);
  });

  it("maps created keys with one-time secret and UTC expiry text", () => {
    const firstKey = inventory.keys[0];
    if (!firstKey) throw new Error("Missing sample key");
    const created: CreateApiKeyResponse = {
      key: firstKey,
      secret: "sdr_test_example_only_not_a_real_key_034a",
    };
    expect(toCreatedKey(created)).toEqual({
      secret: created.secret,
      key: {
        name: "macbook-cli",
        scopes: ["cli:read", "api:read"],
        masked: "sdr_test_····4f9a",
        expires: "Expires Jan 3, 2027",
      },
    });
  });

  it("maps usage telemetry and overview snapshots without retaining revoked keys in active overview", () => {
    const usageSnap = toUsageSnapshot(usage, { nowMs });
    expect(usageSnap.firstKey).toBe(false);
    expect(usageSnap.windows["30D"].maximum).toBe(100);
    expect(usageSnap.windows["30D"].rows[0]?.tone).toBe("mint");

    const quietUsage: UsageTelemetryResponse = {
      ...usage,
      window: "24h",
      quota: { used: 0, limit: 1000, resetsAt: "2026-12-25T00:00:00Z" },
      totals: {
        requests: 0,
        cli: 0,
        mcp: 0,
        http: 0,
        rateLimited: 0,
        authErrors: 0,
        successRate: null,
        latencyMs: null,
      },
      series: [],
      byKey: [],
    };
    expect(toUsageSnapshot(quietUsage, { nowMs }).firstKey).toBe(false);
    expect(toUsageSnapshot(quietUsage, { firstKey: true, nowMs }).firstKey).toBe(true);

    const overviewSnap = toOverviewSnapshot(inventory, usage, {
      workspaceLabel: "Personal workspace",
      selectedUsage: quietUsage,
      displayRange: "24H",
      nowMs,
    });
    expect(overviewSnap.keys).toHaveLength(1);
    expect(overviewSnap.keys[0]?.id).toBe("k_active");
    expect(overviewSnap.requests).toBe(100);
    expect(overviewSnap.surfaces).toEqual({ CLI: 55, MCP: 35, HTTP: 10 });
    expect(overviewSnap.volume["24H"].points).toEqual([]);
    expect(overviewSnap.volume["30D"].points).toHaveLength(1);
  });

  it("maps account membership to Workspace access and limits without fabricating expiryDays", () => {
    expect(toWorkspace(undefined)).toBeUndefined();
    expect(
      toWorkspace({
        status: "waitlisted",
        tier: "free",
        limits: { maxActiveKeys: 0, requestsPerDay: 0 },
      }),
    ).toEqual({ status: "waitlisted" });
    expect(
      toWorkspace({
        status: "active",
        tier: "Pro",
        limits: { maxActiveKeys: 10, requestsPerDay: 5000 },
      }),
    ).toEqual({
      status: "active",
      tier: "Pro",
      dailyQuota: 5000,
      maxKeys: 10,
    });
  });
});
