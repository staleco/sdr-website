import { expect, it, vi } from "vitest";
import { createAdminBffApp } from "./app";
import type { AdminBffDependencies } from "./types";

const origin = "https://admin.example";
const actor = "user_admin";
const email = "example@example.test";
const filter = { search: email, status: "all", invitation: "all", after: 0 };
const page = { entries: [], hasMore: false, totals: { pending: 0, confirmed: 0 } };

function setup(options: Partial<AdminBffDependencies> = {}) {
  const review = vi.fn().mockResolvedValue("ok");
  const app = createAdminBffApp({
    verifySession: async () => ({ userId: actor, isAdmin: true }),
    waitlist: { review },
    ...options,
  });
  function post(path: string, input: unknown, headers = {}) {
    return app.request(`${origin}/api/admin/waitlist/${path}`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json", ...headers },
      body: JSON.stringify(input),
    });
  }
  return { post, review };
}

it.each(["search", "add", "invite", "remove", "resend"])(
  "requires admin privileges for %s",
  async (path) => {
    const verifySession = vi
      .fn<AdminBffDependencies["verifySession"]>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ userId: "user_other", isAdmin: false })
      .mockRejectedValueOnce(new Error("private"));
    const { post, review } = setup({ verifySession });
    for (const status of [401, 403, 401]) {
      const response = await post(path, {});
      expect(response.status).toBe(status);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(await response.text()).not.toContain("private");
    }
    expect(review).not.toHaveBeenCalled();
  },
);

it("rejects cross-origin, missing-origin, oversized, ambiguous and forged requests before dispatch", async () => {
  const { post, review } = setup();
  for (const action of ["search", "add", "invite", "resend", "remove"] as const) {
    const body =
      action === "search"
        ? filter
        : action === "add" || action === "invite"
          ? { email }
          : { id: 1 };
    expect((await post(action, body, { Origin: "" })).status).toBe(403);
    expect(
      (await post(action, body, { Origin: "https://other.example", Referer: `${origin}/waitlist` }))
        .status,
    ).toBe(403);
  }
  expect((await post("invite", { email }, { "Content-Type": "text/plain" })).status).toBe(415);
  expect((await post("invite", { actor: "other", email })).status).toBe(400);
  expect((await post("add", { action: "invite", email })).status).toBe(400);
  expect((await post("search", { ...filter, after: -1 })).status).toBe(400);
  expect((await post("search", { ...filter, search: "x".repeat(4096) })).status).toBe(400);
  expect((await post("remove", { email })).status).toBe(400);
  expect((await post("remove", { id: 0 })).status).toBe(400);
  expect((await post("search?extra=1", filter)).status).toBe(400);
  expect((await post("select", { id: 1 })).status).toBe(404);
  expect(review).not.toHaveBeenCalled();
});

it("forwards only validated commands with server-derived actors and no caching", async () => {
  const { post, review } = setup();
  review.mockResolvedValueOnce(page);
  const response = await post("search", filter);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(response.headers.get("Content-Security-Policy")).toBe(
    "default-src 'none'; frame-ancestors 'none'",
  );
  expect(await response.json()).toEqual({ data: page });
  expect(review).toHaveBeenCalledWith({ action: "search", filter });
  for (const action of ["add", "invite", "remove", "resend"]) {
    const body = action === "add" || action === "invite" ? { email } : { id: 123 };
    const result = await post(action, body);
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({ data: { ok: true } });
    expect(review).toHaveBeenLastCalledWith({ action, actor, ...body });
  }
});

it("sanitizes unexpected responses, outages and command failures", async () => {
  const { post, review } = setup();
  review.mockResolvedValueOnce({ ...page, secret: email }).mockRejectedValueOnce(new Error(email));
  for (const status of [502, 503]) {
    const result = await post("search", filter);
    expect(result.status).toBe(status);
    expect(await result.text()).not.toContain(email);
  }
  review
    .mockResolvedValueOnce("limited")
    .mockResolvedValueOnce("conflict")
    .mockResolvedValueOnce("invalid");
  for (const status of [429, 409, 400])
    expect((await post("invite", { email })).status).toBe(status);
  expect((await setup({ waitlist: undefined }).post("search", filter)).status).toBe(503);
});
