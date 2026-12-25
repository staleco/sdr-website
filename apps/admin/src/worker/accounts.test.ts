import type { AdminAccountPage, AdminAccountSummary } from "@staleco/sdr-api-client/accounts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAdminBffApp } from "./app";
import type { AdminBffDependencies, ServiceFetcher } from "./types";

const origin = "https://admin.example";
const actor = "user_admin_123";

const account: AdminAccountSummary = {
  userId: "user_member_1",
  status: "active",
  tier: "free",
  limits: { maxActiveKeys: 5, requestsPerDay: 1000 },
  updatedAt: "2026-12-24T12:00:00Z",
};

const page: AdminAccountPage = {
  accounts: [account],
  totals: { waitlisted: 2, active: 1, inactive: 0, suspended: 0 },
  nextAfter: null,
  hasMore: false,
};

const validSearch = { status: "all", search: "", after: 0 };
const validStatusChange = { userId: "user_member_1", status: "suspended" };

function setup(options: Partial<AdminBffDependencies> = {}) {
  const fetchSpy = vi.fn<ServiceFetcher["fetch"]>();
  const app = createAdminBffApp({
    verifySession: async () => ({ userId: actor, isAdmin: true }),
    sdrApi: { fetch: fetchSpy },
    ...options,
  });
  function post(path: string, body: unknown, headers: Record<string, string> = {}) {
    return app.request(`${origin}/api/admin/accounts/${path}`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  }
  return { app, post, fetchSpy };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("admin BFF account routes", () => {
  it.each(["search", "status"])(
    "fails closed with 401/403 before touching SDR_API on %s",
    async (path) => {
      const verifySession = vi
        .fn<AdminBffDependencies["verifySession"]>()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ userId: "user_regular", isAdmin: false })
        .mockRejectedValueOnce(new Error("secret_clerk_error"));
      const { post, fetchSpy } = setup({ verifySession });
      for (const status of [401, 403, 401]) {
        const res = await post(path, {});
        expect(res.status).toBe(status);
        expect(res.headers.get("Cache-Control")).toBe("no-store");
        expect(await res.text()).not.toContain("secret_clerk_error");
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    },
  );

  it("rejects cross-origin, wrong type, encoded, oversized, query-bearing, and invalid bodies", async () => {
    const { post, fetchSpy } = setup();
    for (const [path, body] of [
      ["search", validSearch],
      ["status", validStatusChange],
    ] as const) {
      expect((await post(path, body, { Origin: "" })).status).toBe(403);
      expect((await post(path, body, { Origin: "https://evil.example" })).status).toBe(403);
      expect((await post(path, body, { "Content-Type": "text/plain" })).status).toBe(415);
      expect((await post(path, body, { "Content-Encoding": "gzip" })).status).toBe(415);
      expect((await post(`${path}?extra=1`, body)).status).toBe(400);
    }

    expect((await post("search", { ...validSearch, search: "x".repeat(1200) })).status).toBe(413);
    expect((await post("search", { ...validSearch, status: "deleted" })).status).toBe(400);
    expect((await post("search", { ...validSearch, search: "has space" })).status).toBe(400);
    expect((await post("search", { ...validSearch, after: -1 })).status).toBe(400);
    expect((await post("search", { ...validSearch, actor: "spoofed" })).status).toBe(400);
    expect((await post("status", { userId: "user_1", status: "admin" })).status).toBe(400);
    expect((await post("status", { userId: "../bad", status: "active" })).status).toBe(400);
    expect((await post("status", "{bad json")).status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("fails closed with 503 unavailable when SDR_API is unbound", async () => {
    const { post } = setup({ sdrApi: undefined });
    for (const [path, body] of [
      ["search", validSearch],
      ["status", validStatusChange],
    ] as const) {
      const res = await post(path, body);
      expect(res.status).toBe(503);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      await expect(res.json()).resolves.toEqual({
        error: { code: "unavailable", message: "Accounts service unavailable" },
      });
    }
  });

  it("forwards validated search and status mutations with server-derived X-SDR-Admin-Id", async () => {
    const { post, fetchSpy } = setup();
    const updated: AdminAccountSummary = { ...account, status: "suspended" };
    fetchSpy
      .mockResolvedValueOnce(Response.json({ data: page }))
      .mockResolvedValueOnce(Response.json({ data: updated }));

    const searchRes = await post("search", validSearch);
    expect(searchRes.status).toBe(200);
    expect(searchRes.headers.get("Cache-Control")).toBe("no-store");
    expect(searchRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(searchRes.headers.get("Content-Security-Policy")).toBe(
      "default-src 'none'; frame-ancestors 'none'",
    );
    await expect(searchRes.json()).resolves.toEqual({ data: page });
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      "https://sdr-api.internal/internal/admin/accounts/search",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(validSearch),
        headers: expect.objectContaining({ "X-SDR-Admin-Id": actor }),
      }),
    );

    const statusRes = await post("status", validStatusChange);
    expect(statusRes.status).toBe(200);
    await expect(statusRes.json()).resolves.toEqual({ data: updated });
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      "https://sdr-api.internal/internal/admin/accounts/status",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(validStatusChange),
        headers: expect.objectContaining({ "X-SDR-Admin-Id": actor }),
      }),
    );
  });

  it("maps upstream errors without leaking raw bodies and rejects malformed responses", async () => {
    const { post, fetchSpy } = setup();
    const leak = "internal_sql_constraint_secret";
    for (const [upstreamStatus, expectedStatus] of [
      [400, 400],
      [403, 403],
      [404, 404],
      [409, 409],
      [429, 429],
      [500, 502],
      [503, 503],
    ] as const) {
      fetchSpy.mockResolvedValueOnce(new Response(leak, { status: upstreamStatus }));
      const res = await post("status", validStatusChange);
      expect(res.status).toBe(expectedStatus);
      expect(await res.text()).not.toContain(leak);
    }

    fetchSpy.mockResolvedValueOnce(Response.json({ data: { ...page, extra: true } }));
    expect((await post("search", validSearch)).status).toBe(502);

    // Reject an upstream status response that does not match the requested user/status.
    fetchSpy.mockResolvedValueOnce(Response.json({ data: { ...account, status: "active" } }));
    expect((await post("status", validStatusChange)).status).toBe(502);

    fetchSpy.mockRejectedValueOnce(new Error(leak));
    const threw = await post("search", validSearch);
    expect(threw.status).toBe(503);
    expect(await threw.text()).not.toContain(leak);
  });

  it("aborts upstream requests after the 6,000 ms deadline and returns 503", async () => {
    vi.useFakeTimers();
    let capturedSignal: AbortSignal | undefined;
    const { post, fetchSpy } = setup();
    fetchSpy.mockImplementationOnce(async (_url, init) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise<Response>(() => {});
    });

    const pending = post("search", validSearch);
    await vi.advanceTimersByTimeAsync(6000);
    const res = await pending;
    expect(res.status).toBe(503);
    expect(capturedSignal?.aborted).toBe(true);
  });
});
