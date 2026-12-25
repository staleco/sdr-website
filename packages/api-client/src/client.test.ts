import { describe, expect, it, vi } from "vitest";
import { ApiError, createAdminApiClient, createApiClient } from "./client";

describe("createApiClient", () => {
  it("unwraps data envelopes from same-origin dashboard BFF responses", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ data: { status: "ok", service: "sdr-dashboard-bff" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const client = createApiClient({ fetchImpl: fetchMock });
    const result = await client.getHealth();

    expect(result).toEqual({ status: "ok", service: "sdr-dashboard-bff" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/health",
      expect.objectContaining({ credentials: "same-origin" }),
    );
  });

  it("throws a typed ApiError on non-2xx BFF error envelopes", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: "unauthorized", message: "Authentication required" },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
    );

    const client = createApiClient({ fetchImpl: fetchMock });

    await expect(client.getMe()).rejects.toEqual(
      expect.objectContaining({
        name: "ApiError",
        status: 401,
        code: "unauthorized",
        message: "Authentication required",
      }),
    );
    await expect(client.getMe()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("createAdminApiClient", () => {
  it("unwraps admin session envelopes from /api/admin/me", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ data: { userId: "user_admin_1", role: "admin" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const client = createAdminApiClient({ fetchImpl: fetchMock });
    const result = await client.getAdminMe();

    expect(result).toEqual({ userId: "user_admin_1", role: "admin" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/me",
      expect.objectContaining({ credentials: "same-origin" }),
    );
  });

  it("keeps private searches and writes out of URLs and refuses redirects", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({
          data: { entries: [], totals: { pending: 0, confirmed: 0 }, hasMore: false },
        }),
      )
      .mockImplementation(async () => Response.json({ data: { ok: true } }));
    const client = createAdminApiClient({ fetchImpl });
    const email = "reader@example.test";
    const filter = { status: "pending", invitation: "all", search: email, after: 0 } as const;
    await client.searchWaitlist(filter);
    await client.changeWaitlist({ action: "invite", email });
    await client.changeWaitlist({ action: "remove", id: 42 });
    const expected = [
      ["search", filter],
      ["invite", { email }],
      ["remove", { id: 42 }],
    ];
    for (const [action, input] of expected) {
      expect(fetchImpl).toHaveBeenCalledWith(
        `/api/admin/waitlist/${action}`,
        expect.objectContaining({
          body: JSON.stringify(input),
          credentials: "same-origin",
          method: "POST",
          cache: "no-store",
          mode: "same-origin",
          redirect: "error",
        }),
      );
    }
  });

  it("never treats a malformed success response as a waitlist change", async () => {
    const client = createAdminApiClient({ fetchImpl: async () => Response.json({ data: {} }) });
    await expect(client.changeWaitlist({ action: "remove", id: 3 })).rejects.toMatchObject({
      status: 502,
    });
  });

  it("throws a typed 403 ApiError when admin access is forbidden", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: "forbidden", message: "Admin access required" },
        }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      ),
    );

    const client = createAdminApiClient({ fetchImpl: fetchMock });

    await expect(client.getAdminMe()).rejects.toEqual(
      expect.objectContaining({
        name: "ApiError",
        status: 403,
        code: "forbidden",
        message: "Admin access required",
      }),
    );
  });

  it("posts account searches and status changes with same-origin no-redirect options", async () => {
    const account = {
      userId: "user_member_1",
      status: "suspended" as const,
      tier: "free",
      limits: { maxActiveKeys: 5, requestsPerDay: 1000 },
      updatedAt: "2026-12-24T12:00:00Z",
    };
    const page = {
      accounts: [account],
      totals: { waitlisted: 0, active: 0, inactive: 0, suspended: 1 },
      nextAfter: null,
      hasMore: false,
    };
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ data: page }))
      .mockResolvedValueOnce(Response.json({ data: account }));
    const client = createAdminApiClient({ fetchImpl });

    const filter = { status: "suspended", search: "user_member", after: 0 } as const;
    const change = { userId: "user_member_1", status: "suspended" } as const;

    await expect(client.searchAccounts(filter)).resolves.toEqual(page);
    await expect(client.updateAccountStatus(change)).resolves.toEqual(account);

    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      "/api/admin/accounts/search",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(filter),
        credentials: "same-origin",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
      }),
    );
    expect(fetchImpl).toHaveBeenNthCalledWith(
      2,
      "/api/admin/accounts/status",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(change),
        credentials: "same-origin",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
      }),
    );
  });

  it("rejects invalid account inputs before fetch and malformed responses with 502", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => Response.json({ data: {} }));
    const client = createAdminApiClient({ fetchImpl });

    await expect(
      client.searchAccounts({ status: "all", search: "bad space", after: 0 }),
    ).rejects.toMatchObject({ status: 400, code: "invalid_request" });
    await expect(
      client.updateAccountStatus({ userId: "../bad", status: "active" }),
    ).rejects.toMatchObject({ status: 400, code: "invalid_request" });
    expect(fetchImpl).not.toHaveBeenCalled();

    await expect(
      client.searchAccounts({ status: "all", search: "", after: 0 }),
    ).rejects.toMatchObject({ status: 502, code: "invalid_response" });
    await expect(
      client.updateAccountStatus({ userId: "user_member_1", status: "active" }),
    ).rejects.toMatchObject({ status: 502, code: "invalid_response" });
  });
});
