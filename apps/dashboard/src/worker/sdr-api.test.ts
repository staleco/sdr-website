import type {
  ApiKeyInventoryResponse,
  CreateApiKeyResponse,
  UsageTelemetryResponse,
} from "@staleco/sdr-api-client";
import { describe, expect, it, vi } from "vitest";
import { createBffApp } from "./app";
import type { BffDependencies } from "./types";

const origin = "https://dashboard.example";
const userId = "user_test_123";

const sampleKey = {
  id: "key_test_1",
  name: "macbook-cli",
  prefix: "sdr_test_····4f9a",
  scopes: ["cli:read", "api:read"] as const,
  createdAt: "2026-12-20T00:00:00Z",
  lastUsedAt: null,
  expiresAt: "2027-01-19T00:00:00Z",
  status: "active" as const,
};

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
    rateLimited: 0,
    authErrors: 0,
    successRate: 100,
    latencyMs: { median: 4, p95: 12 },
  },
  series: [{ label: "Dec 24", cli: 80, mcp: 30, http: 10 }],
  byKey: [
    {
      id: "key_test_1",
      name: "macbook-cli",
      prefix: "sdr_test_····4f9a",
      scopes: ["cli:read", "api:read"],
      lastUsedAt: null,
      expiresAt: "2027-01-19T00:00:00Z",
      status: "active",
      requests: 120,
    },
  ],
};

function setup(options: Partial<BffDependencies> = {}) {
  const fetch = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();
  const app = createBffApp({
    verifySession: async () => ({ userId }),
    sdrApi: { fetch },
    ...options,
  });
  return { app, fetch };
}

describe("dashboard BFF SDR_API routes", () => {
  it("fails closed with 401 across key and usage routes before touching SDR_API", async () => {
    const { app, fetch } = setup({ verifySession: async () => null });
    for (const [method, path] of [
      ["GET", "/api/keys"],
      ["POST", "/api/keys"],
      ["DELETE", "/api/keys/key_test_1"],
      ["GET", "/api/usage"],
    ] as const) {
      const response = await app.request(`${origin}${path}`, { method });
      expect(response.status).toBe(401);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns 503 when SDR_API is unbound", async () => {
    const { app } = setup({ sdrApi: undefined });
    for (const [method, path, init] of [
      ["GET", "/api/keys", {}],
      [
        "POST",
        "/api/keys",
        {
          headers: { Origin: origin, "Content-Type": "application/json" },
          body: JSON.stringify({ name: "cli", scopes: ["cli:read"], expiration: "30d" }),
        },
      ],
      ["DELETE", "/api/keys/key_test_1", { headers: { Origin: origin } }],
      ["GET", "/api/usage", {}],
    ] as const) {
      const response = await app.request(`${origin}${path}`, { method, ...init });
      expect(response.status).toBe(503);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      await expect(response.json()).resolves.toEqual({
        error: { code: "unavailable", message: "Account backend unavailable" },
      });
    }
  });

  it("rejects cross-origin, malformed, and out-of-bounds inputs before upstream calls", async () => {
    const { app, fetch } = setup();

    expect(
      (
        await app.request(`${origin}/api/keys`, {
          method: "POST",
          headers: { Origin: "https://other.example", "Content-Type": "application/json" },
          body: JSON.stringify({ name: "cli", scopes: ["cli:read"], expiration: "30d" }),
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(`${origin}/api/keys/key_test_1`, {
          method: "DELETE",
          headers: { Origin: "" },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(`${origin}/api/keys`, {
          method: "POST",
          headers: { Origin: origin, "Content-Type": "text/plain" },
          body: "{}",
        })
      ).status,
    ).toBe(415);
    expect(
      (
        await app.request(`${origin}/api/keys`, {
          method: "POST",
          headers: { Origin: origin, "Content-Type": "application/json" },
          body: JSON.stringify({ name: "x".repeat(2048), scopes: ["cli:read"], expiration: "30d" }),
        })
      ).status,
    ).toBe(413);
    expect(
      (
        await app.request(`${origin}/api/keys`, {
          method: "POST",
          headers: { Origin: origin, "Content-Type": "application/json" },
          body: JSON.stringify({ name: "cli", scopes: ["admin:all"], expiration: "30d" }),
        })
      ).status,
    ).toBe(400);
    expect((await app.request(`${origin}/api/usage?window=90d`)).status).toBe(400);
    expect((await app.request(`${origin}/api/usage?window=7d&extra=1`)).status).toBe(400);
    expect((await app.request(`${origin}/api/keys?userId=user_other`)).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("forwards authenticated key and usage operations with server-derived user identity", async () => {
    const { app, fetch } = setup();
    fetch
      .mockResolvedValueOnce(Response.json({ data: sampleInventory }))
      .mockResolvedValueOnce(Response.json({ data: sampleCreated }, { status: 201 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(Response.json({ data: sampleUsage }));

    const listRes = await app.request(`${origin}/api/keys`, {
      headers: { Cookie: "__session=secret", "X-User-Id": "user_spoofed" },
    });
    expect(listRes.status).toBe(200);
    expect(listRes.headers.get("Cache-Control")).toBe("no-store");
    await expect(listRes.json()).resolves.toEqual({ data: sampleInventory });

    const [firstUrl, firstInit] = fetch.mock.calls[0] ?? [];
    expect(firstUrl).toBe("https://sdr-api.internal/internal/keys");
    const forwardedHeaders = new Headers(firstInit?.headers);
    expect(forwardedHeaders.get("X-SDR-User-Id")).toBe(userId);
    expect(forwardedHeaders.has("cookie")).toBe(false);
    expect(forwardedHeaders.has("x-user-id")).toBe(false);

    const createRes = await app.request(`${origin}/api/keys`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "  macbook-cli  ",
        scopes: ["cli:read", "api:read"],
        expiration: "30d",
      }),
    });
    expect(createRes.status).toBe(201);
    expect(createRes.headers.get("Cache-Control")).toBe("no-store");
    await expect(createRes.json()).resolves.toEqual({ data: sampleCreated });
    expect(fetch.mock.calls[1]?.[1]?.body).toBe(
      JSON.stringify({ name: "macbook-cli", scopes: ["cli:read", "api:read"], expiration: "30d" }),
    );

    const revokeRes = await app.request(`${origin}/api/keys/key_test_1`, {
      method: "DELETE",
      headers: { Origin: origin },
    });
    expect(revokeRes.status).toBe(200);
    await expect(revokeRes.json()).resolves.toEqual({ data: { ok: true } });

    const usageRes = await app.request(`${origin}/api/usage?window=7d`);
    expect(usageRes.status).toBe(200);
    await expect(usageRes.json()).resolves.toEqual({ data: sampleUsage });
    expect(fetch.mock.calls[3]?.[0]).toBe("https://sdr-api.internal/internal/usage?window=7d");
  });

  it("maps upstream errors safely and rejects malformed or leaky upstream payloads", async () => {
    const { app, fetch } = setup();
    fetch
      .mockResolvedValueOnce(new Response("waitlisted internal detail", { status: 403 }))
      .mockResolvedValueOnce(new Response("sql error stack", { status: 500 }))
      .mockResolvedValueOnce(
        Response.json({
          data: {
            ...sampleInventory,
            keys: [{ ...sampleKey, secret: "sdr_live_should_never_leak" }],
          },
        }),
      );

    const denied = await app.request(`${origin}/api/keys`);
    expect(denied.status).toBe(403);
    expect(await denied.text()).not.toContain("waitlisted internal detail");

    const badGateway = await app.request(`${origin}/api/keys`);
    expect(badGateway.status).toBe(502);
    expect(await badGateway.text()).not.toContain("sql error stack");

    const leaky = await app.request(`${origin}/api/keys`);
    expect(leaky.status).toBe(502);
    expect(await leaky.text()).not.toContain("sdr_live_should_never_leak");
  });

  it("times out stalled SDR_API calls cleanly with 503", async () => {
    vi.useFakeTimers();
    try {
      const { app, fetch } = setup();
      fetch.mockImplementationOnce(() => new Promise(() => {}));
      const pending = app.request(`${origin}/api/keys`);
      await vi.advanceTimersByTimeAsync(6000);
      const response = await pending;
      expect(response.status).toBe(503);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
    } finally {
      vi.useRealTimers();
    }
  });

  it("enriches GET /api/me via SDR_API and fails closed on unenrolled or unavailable accounts", async () => {
    const { app, fetch } = setup();
    const waitlisted = {
      status: "waitlisted",
      tier: "free",
      limits: { maxActiveKeys: 0, requestsPerDay: 0 },
    };
    fetch
      .mockResolvedValueOnce(Response.json({ data: waitlisted }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json({ data: { status: "unknown" } }))
      .mockResolvedValueOnce(new Response("internal failure", { status: 500 }));

    const ok = await app.request(`${origin}/api/me`, {
      headers: { Cookie: "__session=secret", "X-User-Id": "user_spoofed" },
    });
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Cache-Control")).toBe("no-store");
    await expect(ok.json()).resolves.toEqual({ data: { userId, account: waitlisted } });
    const headers = new Headers(fetch.mock.calls[0]?.[1]?.headers);
    expect(headers.get("X-SDR-User-Id")).toBe(userId);
    expect(headers.has("cookie")).toBe(false);
    expect(headers.has("x-user-id")).toBe(false);

    const unenrolled = await app.request(`${origin}/api/me`);
    expect(unenrolled.status).toBe(403);
    await expect(unenrolled.json()).resolves.toEqual({
      error: { code: "forbidden", message: "Account enrollment required" },
    });

    expect((await app.request(`${origin}/api/me`)).status).toBe(502);
    const bad = await app.request(`${origin}/api/me`);
    expect(bad.status).toBe(502);
    expect(await bad.text()).not.toContain("internal failure");
  });
});
