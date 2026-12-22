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
});
