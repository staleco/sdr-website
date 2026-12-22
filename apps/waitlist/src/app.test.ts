import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { URL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createWaitlistApp } from "./app";

const url = "http://localhost:5173/waitlist/signup";
const headers = {
  Origin: "http://localhost:5173",
  "Content-Type": "application/json",
  "CF-Connecting-IP": "192.0.2.8",
};
const body = JSON.stringify({ email: "reader@example.test" });

function setup() {
  const limit = vi.fn(async (_key: string) => ({ success: true }));
  const insert = vi.fn(async (_sql: string, _email: string) => ({ success: true }));
  const app = createWaitlistApp({ limit, insert });
  const post = (content = body, overrides = {}) =>
    app.request(url, { method: "POST", headers: { ...headers, ...overrides }, body: content });
  return { app, limit, insert, post };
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
      const { insert, post } = setup();
      insert.mockImplementation(async (sql, email) => {
        db.prepare(sql).run(email);
        return { success: true };
      });
      const first = await post(JSON.stringify({ email: " Reader@EXAMPLE.test " }));
      const entry = db.prepare("SELECT * FROM waitlist").get();
      expect(entry).toEqual({
        email: "Reader@example.test",
        registered_at: expect.any(String),
        status: "pending",
      });
      db.exec("UPDATE waitlist SET status = 'invited', registered_at = '2026-01-01 00:00:00'");
      const retries = await Promise.all([post(), post()]);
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
    const padded = `${body}${" ".repeat(1024)}`;
    expect((await post(padded)).status).toBe(413);
    expect((await post(padded, { "Content-Length": "10" })).status).toBe(413);
    expect((await post(body, { "Content-Length": "1025" })).status).toBe(413);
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
    const { limit, insert, post } = setup();
    limit.mockResolvedValueOnce({ success: false });
    const denied = await post("{");
    expect(limit).toHaveBeenCalledWith("192.0.2.8");
    expect(denied.status).toBe(429);
    expect(denied.headers.get("Retry-After")).toBe("60");
    limit.mockRejectedValueOnce(new Error("limiter failed"));
    expect((await post()).status).toBe(503);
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
