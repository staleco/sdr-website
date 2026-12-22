import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { URL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createWaitlistApp } from "./app";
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
  const insert = vi.fn(async (_sql: string, _email: string) => ({ success: true }));
  const verify = vi.fn<VerifyToken>().mockResolvedValue("verified");
  const app = createWaitlistApp({ limit, verify, insert });
  const post = (content = body, overrides = {}) =>
    app.request(url, { method: "POST", headers: { ...headers, ...overrides }, body: content });
  return { app, limit, verify, insert, post };
}

describe("POST /waitlist/signup", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("executes the migration and preserves one original entry across concurrent retries", async () => {
    const db = new DatabaseSync(":memory:");
    try {
      db.exec(readFileSync(new URL("../migrations/0001_waitlist.sql", import.meta.url), "utf8"));
      const { insert, post, verify } = setup();
      insert.mockImplementation(async (sql, email) => {
        db.prepare(sql).run(email);
        return { success: true };
      });
      const first = await post(payload(" Reader@EXAMPLE.test "));
      const entry = db.prepare("SELECT * FROM waitlist").get();
      expect(entry).toEqual({
        email: "Reader@example.test",
        registered_at: expect.any(String),
        status: "pending",
      });
      db.exec("UPDATE waitlist SET status = 'invited', registered_at = '2026-01-01 00:00:00'");
      const retries = await Promise.all([
        post(payload(address, "retry-1")),
        post(payload(address, "retry-2")),
      ]);
      expect(verify.mock.calls.map(([token]) => token)).toEqual([
        "synthetic-token",
        "retry-1",
        "retry-2",
      ]);
      for (const response of [first, ...retries]) {
        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(await response.json()).toEqual({ data: { registered: true } });
      }
      expect(db.prepare("SELECT * FROM waitlist").all()).toEqual([
        { email: "Reader@example.test", status: "invited", registered_at: "2026-01-01 00:00:00" },
      ]);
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
    insert.mockResolvedValueOnce({ success: false });
    for (const response of [await post(), await post()]) {
      expect(response.status).toBe(503);
      expect(await response.text()).not.toContain("reader@example.test");
    }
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
});
