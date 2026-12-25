import { afterEach, describe, expect, it, vi } from "vitest";
import { openDatabase } from "../../scripts/local-server";
import { createWaitlistApp } from "./app";
import { localAdmission } from "./origins";
import type { Query } from "./registrations";
import type { VerifyToken } from "./turnstile";

const url = "http://localhost:5173/waitlist/signup";
const headers = {
  Origin: "http://localhost:5173",
  "Content-Type": "application/json",
  "CF-Connecting-IP": "192.0.2.8",
};
const address = "reader@example.test";
const payload = (email: string, token: unknown = "synthetic-token") =>
  JSON.stringify({ email, "cf-turnstile-response": token });
const body = payload(address);

function setup() {
  const limit = vi.fn(async (_key: string) => ({ success: true }));
  const insert = vi.fn<Query>().mockResolvedValue([]);
  const verify = vi.fn<VerifyToken>().mockResolvedValue("verified");
  const app = createWaitlistApp({ admits: localAdmission, limit, verify, query: insert });
  const post = (content = body, overrides = {}) =>
    app.request(url, { method: "POST", headers: { ...headers, ...overrides }, body: content });
  return { app, limit, verify, insert, post };
}

describe.each(["verify", "unsubscribe"])("POST /waitlist/%s", (action) => {
  const endpoint = `http://localhost:5173/waitlist/${action}`;
  const token = "a".repeat(64);
  const init = { method: "POST", headers, body: JSON.stringify({ token }) };

  it("denies GET, cross-origin, oversized and malformed requests before storage", async () => {
    const { app, insert, limit } = setup();
    expect((await app.request(endpoint)).status).toBe(405);
    expect((await app.request(`${endpoint}?token=test`, init)).status).toBe(400);
    const foreign = { ...headers, Origin: "https://other.example" };
    expect((await app.request(endpoint, { ...init, headers: foreign })).status).toBe(403);
    if (action === "verify") {
      const otherHost = { ...headers, Origin: "http://127.0.0.1:5173" };
      expect((await app.request(endpoint, { ...init, headers: otherHost })).status).toBe(403);
    }
    for (const value of [{ token, email: address }, { token: "bad" }, { email: address }, null]) {
      const response = await app.request(endpoint, { ...init, body: JSON.stringify(value) });
      expect(response.status).toBe(400);
    }
    const oversized = await app.request(endpoint, { ...init, body: "x".repeat(4097) });
    expect(oversized.status).toBe(413);
    limit.mockResolvedValueOnce({ success: false });
    expect((await app.request(endpoint, init)).status).toBe(429);
    expect(insert).not.toHaveBeenCalled();
  });

  it("accepts unknown links privately, requiring a successful database response", async () => {
    const { app, insert, verify } = setup();
    const response = await app.request(endpoint, init);
    if (action === "verify") {
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: { status: "invalid" } });
    } else {
      expect(response.status).toBe(204);
    }
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(verify).not.toHaveBeenCalled();
    expect(insert.mock.calls[0]?.[1]).not.toBe(token);
    insert.mockRejectedValueOnce(new Error(token));
    const failed = await app.request(endpoint, init);
    expect(failed.status).toBe(503);
    expect(await failed.text()).not.toContain(token);
  });
});

describe("POST /waitlist/signup", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("acknowledges new, pending and invited addresses without enrolling anyone", async () => {
    const db = openDatabase(":memory:");
    try {
      const { insert, post, verify } = setup();
      insert.mockImplementation(async (sql, ...args) => db.prepare(sql).all(...args));
      const first = await post(payload(" Reader@EXAMPLE.test "));
      const entry = db.prepare("SELECT * FROM waitlist_requests").get();
      expect(entry).toMatchObject({
        email: "Reader@example.test",
        delivery: "queued",
        digest: null,
        due_at: expect.any(Number),
      });
      expect(db.prepare("SELECT * FROM waitlist").all()).toEqual([]);
      db.exec("INSERT INTO waitlist (email, status) VALUES ('member@example.test', 'invited')");
      const member = db.prepare("SELECT * FROM waitlist").get();
      const retries = await Promise.all([
        post(payload(address, "retry-1")),
        post(payload(address, "retry-2")),
        post(payload("MEMBER@example.test", "retry-3")),
      ]);
      expect(verify.mock.calls.map(([token]) => token)).toEqual([
        "synthetic-token",
        "retry-1",
        "retry-2",
        "retry-3",
      ]);
      for (const response of [first, ...retries]) {
        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(await response.json()).toEqual({ data: { accepted: true } });
      }
      expect(db.prepare("SELECT * FROM waitlist").all()).toEqual([member]);
      expect(db.prepare("SELECT * FROM waitlist_requests").all()).toEqual([entry]);
    } finally {
      db.close();
    }
  });

  it.each([
    "",
    "{",
    "null",
    "[]",
    '{"email":true}',
    '{"email":"guest@example.test","status":"invited"}',
    '{"email":"read..er@example.test"}',
    '{"email":"guest@-domain.test"}',
    '{"email":"guest@example"}',
    '{"email":"a@b.c@d.test"}',
    JSON.stringify({ email: "reader\r\nBcc:guest@example.test" }),
    JSON.stringify({ email: `${"a".repeat(65)}@example.test` }),
    JSON.stringify({ email: `a@${"b".repeat(64)}.test` }),
  ])("rejects malformed input without writing or reflecting it (case %#)", async (content) => {
    const { post, insert } = setup();
    const response = await post(content);
    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain("@");
    expect(insert).not.toHaveBeenCalled();
  });

  it("limits actual bytes independently of the declared size", async () => {
    const { post, insert } = setup();
    const padded = `${body}${" ".repeat(4096)}`;
    expect((await post(padded)).status).toBe(413);
    expect((await post(padded, { "Content-Length": "10" })).status).toBe(413);
    expect((await post(body, { "Content-Length": "4097" })).status).toBe(413);
    expect((await post(body, { "Content-Type": "text/plain" })).status).toBe(415);
    expect((await post(body, { "Content-Encoding": "gzip" })).status).toBe(415);
    expect(insert).not.toHaveBeenCalled();
  });

  it("denies public hosts, other origins, queries and unrecognized routes", async () => {
    const { app, insert, post } = setup();
    const init = { method: "POST", body, headers };
    expect((await app.request("https://sdr.example/waitlist/signup", init)).status).toBe(403);
    expect((await post(body, { Origin: "https://other.example" })).status).toBe(403);
    expect((await post(body, { Origin: "" })).status).toBe(403);
    expect((await app.request(`${url}?email=synthetic`, init)).status).toBe(400);
    expect((await app.request(`${url}/list`, init)).status).toBe(404);
    expect((await app.request(url)).status).toBe(405);
    expect(insert).not.toHaveBeenCalled();
  });

  it("limits attempts before parsing the body and fails closed on a limiter outage", async () => {
    const { limit, insert, post, verify } = setup();
    limit.mockResolvedValueOnce({ success: false });
    const denied = await post("{");
    expect(limit).toHaveBeenCalledWith("192.0.2.8");
    expect(denied.status).toBe(429);
    expect(denied.headers.get("Retry-After")).toBe("60");
    limit.mockRejectedValueOnce(new Error("limiter failed"));
    expect((await post()).status).toBe(503);
    expect(verify).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it("checks the token before Siteverify and accepts its maximum length", async () => {
    const { verify, insert, post } = setup();
    expect((await post(JSON.stringify({ email: address }))).status).toBe(403);
    for (const token of [false, null, "", "  ", "a\nb", "x".repeat(2049)]) {
      expect((await post(payload(address, token))).status).toBe(403);
    }
    expect(verify).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
    expect((await post(payload(address, "x".repeat(2048)))).status).toBe(200);
  });

  it("never writes or leaks tokens when verification fails", async () => {
    const { verify, insert, post } = setup();
    verify.mockResolvedValueOnce("rejected").mockResolvedValueOnce("unavailable");
    verify.mockRejectedValueOnce(new Error("synthetic-token"));
    for (const expected of [403, 503, 503]) {
      const response = await post();
      expect(response.status).toBe(expected);
      expect(await response.text()).not.toMatch(/synthetic-token|reader@/);
    }
    expect(insert).not.toHaveBeenCalled();
  });

  it("aborts a stalled verification and discards a late success", async () => {
    vi.useFakeTimers();
    const { verify, insert, post } = setup();
    let finish = () => {};
    verify.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve("verified");
        }),
    );
    const response = post();
    await vi.advanceTimersByTimeAsync(6000);
    expect((await response).status).toBe(503);
    expect(verify.mock.calls[0]?.[1].aborted).toBe(true);
    finish();
    await Promise.resolve();
    expect(insert).not.toHaveBeenCalled();
  });

  it("does not echo or log database errors or acknowledge failed writes", async () => {
    const { insert, post } = setup();
    const log = vi.spyOn(console, "error");
    insert.mockRejectedValueOnce(new Error("reader@example.test"));
    const response = await post();
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("reader@example.test");
    expect(log).not.toHaveBeenCalled();
  });

  it("bounds a stalled limiter and never writes after timeout", async () => {
    vi.useFakeTimers();
    const { limit, insert, post } = setup();
    let resume = () => {};
    limit.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resume = () => resolve({ success: true });
        }),
    );
    const response = post();
    await vi.advanceTimersByTimeAsync(6000);
    expect((await response).status).toBe(503);
    resume();
    await Promise.resolve();
    expect(insert).not.toHaveBeenCalled();
  });

  it("attaches API security headers on waitlist success and error responses", async () => {
    const { app, post } = setup();
    for (const response of [
      await post(),
      await post("{"),
      await app.request("https://sdr.example/waitlist/signup", { method: "GET" }),
    ]) {
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(response.headers.get("Content-Security-Policy")).toBe(
        "default-src 'none'; frame-ancestors 'none'",
      );
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(response.headers.get("X-Frame-Options")).toBe("DENY");
      expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
      expect(response.headers.get("Permissions-Policy")).toContain("camera=()");
    }
  });
});
