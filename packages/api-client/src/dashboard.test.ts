import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient } from "./client";
import type {
  ApiKeyInventoryResponse,
  CreateApiKeyResponse,
  UsageTelemetryResponse,
} from "./types";

const sampleKey = {
  id: "key_test_1",
  name: "macbook-cli",
  prefix: "sdr_test_····4f9a",
  scopes: ["cli:read", "api:read"],
  createdAt: "2026-12-20T00:00:00Z",
  lastUsedAt: "2026-12-24T12:00:00Z",
  expiresAt: "2027-01-19T00:00:00Z",
  status: "active",
} as const;

const sampleInventory: ApiKeyInventoryResponse = {
  keys: [{ ...sampleKey, scopes: [...sampleKey.scopes] }],
  limits: { maxActiveKeys: 5, defaultExpiration: "30d" },
};

const sampleCreated: CreateApiKeyResponse = {
  key: { ...sampleKey, scopes: [...sampleKey.scopes] },
  secret: "sdr_test_example_only_not_a_real_key_034a",
};

const sampleUsage: UsageTelemetryResponse = {
  window: "7d",
  quota: { used: 420, limit: 1000, resetsAt: "2026-12-25T00:00:00Z" },
  totals: {
    requests: 120,
    cli: 80,
    mcp: 30,
    http: 10,
    rateLimited: 1,
    authErrors: 0,
    successRate: 99.17,
    latencyMs: { median: 4, p95: 14 },
  },
  series: [{ label: "Dec 24", cli: 80, mcp: 30, http: 10 }],
  byKey: [
    {
      id: "key_test_1",
      name: "macbook-cli",
      prefix: "sdr_test_····4f9a",
      scopes: ["cli:read", "api:read"],
      lastUsedAt: "2026-12-24T12:00:00Z",
      expiresAt: "2027-01-19T00:00:00Z",
      status: "active",
      requests: 120,
    },
  ],
};

describe("dashboard apiClient key & usage operations", () => {
  it("lists masked keys and rejects responses containing unexpected secret fields", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ data: sampleInventory }))
      .mockResolvedValueOnce(
        Response.json({
          data: {
            ...sampleInventory,
            keys: [{ ...sampleKey, secret: "sdr_test_leaked_secret_value" }],
          },
        }),
      );
    const client = createApiClient({ fetchImpl });

    await expect(client.getKeys()).resolves.toEqual(sampleInventory);
    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/keys",
      expect.objectContaining({
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
      }),
    );

    await expect(client.getKeys()).rejects.toMatchObject({
      status: 502,
      code: "invalid_response",
    });
  });

  it("validates key creation input before fetch and returns one-time secrets", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ data: sampleCreated }, { status: 201 }));
    const client = createApiClient({ fetchImpl });

    await expect(
      client.createKey({ name: "  ", scopes: ["cli:read"], expiration: "30d" }),
    ).rejects.toMatchObject({ status: 400, code: "invalid_request" });
    await expect(
      client.createKey({ name: "cli", scopes: [], expiration: "30d" }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(fetchImpl).not.toHaveBeenCalled();

    const result = await client.createKey({
      name: "  macbook-cli  ",
      scopes: ["cli:read", "api:read"],
      expiration: "30d",
    });
    expect(result).toEqual(sampleCreated);
    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/keys",
      expect.objectContaining({
        method: "POST",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "strict-origin",
        body: JSON.stringify({
          name: "macbook-cli",
          scopes: ["cli:read", "api:read"],
          expiration: "30d",
        }),
      }),
    );
  });

  it("validates key identifiers and confirms revocation", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ data: { ok: true } }))
      .mockResolvedValueOnce(Response.json({ data: {} }));
    const client = createApiClient({ fetchImpl });

    await expect(client.revokeKey("../other")).rejects.toMatchObject({
      status: 400,
      code: "invalid_request",
    });
    expect(fetchImpl).not.toHaveBeenCalled();

    await expect(client.revokeKey("key_test_1")).resolves.toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/keys/key_test_1",
      expect.objectContaining({
        method: "DELETE",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
      }),
    );

    await expect(client.revokeKey("key_test_1")).rejects.toMatchObject({
      status: 502,
      code: "invalid_response",
    });
  });

  it("fetches validated usage telemetry by window and rejects invalid shapes", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ data: sampleUsage }))
      .mockResolvedValueOnce(Response.json({ data: { ...sampleUsage, series: "bad" } }));
    const client = createApiClient({ fetchImpl });

    await expect(client.getUsage("7d")).resolves.toEqual(sampleUsage);
    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/usage?window=7d",
      expect.objectContaining({
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
      }),
    );

    await expect(client.getUsage("30d")).rejects.toMatchObject({
      status: 502,
      code: "invalid_response",
    });
  });

  it("validates dashboard analytics events and sends approved payloads to /api/analytics", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    const client = createApiClient({ fetchImpl });
    const occurredAt = "2026-12-24T12:00:00.000Z";

    await expect(
      client.sendAnalyticsEvent({
        name: "experiment_exposed",
        experiment: "unknown_exp",
        variant: "a",
        occurredAt,
      }),
    ).rejects.toMatchObject({ status: 400, code: "invalid_request" });
    await expect(
      client.sendAnalyticsEvent({
        name: "quick_connect_viewed",
        occurredAt: "not-a-date",
      }),
    ).rejects.toMatchObject({ status: 400, code: "invalid_request" });
    expect(fetchImpl).not.toHaveBeenCalled();

    const event = { name: "quick_connect_selected", method: "cli", occurredAt } as const;
    await expect(client.sendAnalyticsEvent(event)).resolves.toBeUndefined();
    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/analytics",
      expect.objectContaining({
        method: "POST",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
        body: JSON.stringify(event),
      }),
    );
  });
});
