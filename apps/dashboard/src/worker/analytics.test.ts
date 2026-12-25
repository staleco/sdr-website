import { describe, expect, it, vi } from "vitest";
import { deriveOpaqueAnalyticsId } from "./analytics";
import { createBffApp } from "./app";
import type { BffDependencies } from "./types";

const origin = "https://dashboard.example";
const userId = "user_clerk_private_123";
const occurredAt = "2026-12-24T12:00:00.000Z";
const validToken = "phc_1234567890abcdef1234567890";
const idSecret = "synthetic-analytics-hmac-secret-01";

function post(body: unknown, headers: HeadersInit = {}) {
  return new Request(`${origin}/api/analytics`, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function setup(overrides: Partial<BffDependencies> = {}) {
  const posthogFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
  const sdrFetch = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();
  const app = createBffApp({
    verifySession: async () => ({ userId }),
    analytics: {
      enabled: true,
      region: "eu",
      projectToken: validToken,
      idSecret,
      fetchImpl: posthogFetch,
    },
    ...overrides,
  });
  return { app, posthogFetch, sdrFetch };
}

describe("POST /api/analytics", () => {
  it("fails closed on unauthenticated, cross-origin, malformed, or unknown events", async () => {
    const { app: unauthApp, posthogFetch: unauthFetch } = setup({
      verifySession: async () => null,
    });
    const unauth = await unauthApp.request(post({ name: "quick_connect_viewed", occurredAt }));
    expect(unauth.status).toBe(401);
    expect(unauthFetch).not.toHaveBeenCalled();

    const { app, posthogFetch } = setup();
    expect(
      (
        await app.request(
          post({ name: "quick_connect_viewed", occurredAt }, { Origin: "https://other.example" }),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(
          post({ name: "quick_connect_viewed", occurredAt }, { "Content-Type": "text/plain" }),
        )
      ).status,
    ).toBe(415);
    expect((await app.request(post({ name: "marketing_page_viewed", occurredAt }))).status).toBe(
      400,
    );
    expect(
      (
        await app.request(
          post({
            name: "quick_connect_selected",
            method: "cli",
            occurredAt,
            extra: "forbidden",
          }),
        )
      ).status,
    ).toBe(400);
    expect(posthogFetch).not.toHaveBeenCalled();
  });

  it("denies non-active accounts when SDR_API is bound", async () => {
    const sdrFetch = vi.fn().mockResolvedValueOnce(
      Response.json({
        data: {
          status: "waitlisted",
          tier: "free",
          limits: { maxActiveKeys: 0, requestsPerDay: 0 },
        },
      }),
    );
    const { app, posthogFetch } = setup({ sdrApi: { fetch: sdrFetch } });
    const response = await app.request(post({ name: "quick_connect_viewed", occurredAt }));
    expect(response.status).toBe(403);
    expect(posthogFetch).not.toHaveBeenCalled();
  });

  it("derives an opaque HMAC distinct_id and strips raw Clerk IDs before forwarding to PostHog", async () => {
    const { app, posthogFetch } = setup();
    const response = await app.request(
      post(
        { name: "quick_connect_selected", method: "mcp", occurredAt },
        { Cookie: "__session=secret", "X-User-Id": "user_spoofed" },
      ),
    );
    expect(response.status).toBe(204);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");

    expect(posthogFetch).toHaveBeenCalledTimes(1);
    const [url, init] = posthogFetch.mock.calls[0] ?? [];
    expect(url).toBe("https://eu.i.posthog.com/i/v0/e/");
    expect(init?.redirect).toBe("error");
    const rawBody = String(init?.body ?? "");
    expect(rawBody).not.toContain(userId);
    expect(rawBody).not.toContain("user_spoofed");
    expect(rawBody).not.toContain("__session");

    const expectedId = await deriveOpaqueAnalyticsId(userId, idSecret);
    expect(expectedId).toMatch(/^sdr_dash_[0-9a-f]{64}$/);
    expect(JSON.parse(rawBody)).toEqual({
      api_key: validToken,
      event: "quick_connect_selected",
      distinct_id: expectedId,
      timestamp: occurredAt,
      properties: {
        $process_person_profile: false,
        $geoip_disable: true,
        $ip: null,
        schema_version: 1,
        source: "dashboard",
        method: "mcp",
      },
    });
  });

  it("returns 204 silently when analytics delivery is disabled or PostHog fails", async () => {
    const { app: disabledApp, posthogFetch: disabledFetch } = setup({
      analytics: { enabled: false },
    });
    expect(
      (await disabledApp.request(post({ name: "quick_connect_viewed", occurredAt }))).status,
    ).toBe(204);
    expect(disabledFetch).not.toHaveBeenCalled();

    const failingFetch = vi.fn<typeof fetch>().mockRejectedValueOnce(new Error("network down"));
    const { app: failingApp } = setup({
      analytics: {
        enabled: true,
        region: "us",
        projectToken: validToken,
        idSecret,
        fetchImpl: failingFetch,
      },
    });
    expect(
      (
        await failingApp.request(
          post({
            name: "experiment_exposed",
            experiment: "quick_connect_order",
            variant: "mcp_first",
            occurredAt,
          }),
        )
      ).status,
    ).toBe(204);
    expect(failingFetch).toHaveBeenCalledTimes(1);
  });
});
