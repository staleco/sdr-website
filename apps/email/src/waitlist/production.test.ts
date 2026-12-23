import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase } from "../../scripts/local-server";
import { canSend, handlePublicRequest, runMaintenance } from "./production";
import type { Query } from "./registrations";
import { reviewWaitlist } from "./review";
import { requestVerification } from "./verification";
import { claimVerification, finishVerification } from "./verification-outbox";

const origin = "https://sdr.example";
const email = "reader@example.test";
const signup = { email, "cf-turnstile-response": "synthetic-token" };
const limit = vi.fn<RateLimit["limit"]>();
const siteverify = vi.fn<typeof fetch>();
const send = vi.fn(async (_message: EmailMessage | EmailMessageBuilder) => ({ messageId: "test" }));
const settings = {
  WAITLIST_ORIGIN: origin,
  WAITLIST_INTAKE: "true",
  WAITLIST_DISPATCH: "true",
  EMAIL: { send },
  EMAIL_FROM: "no-reply@sdr.staleco.com",
  TURNSTILE_SECRET: "synthetic-server-secret",
  TURNSTILE_HOSTNAMES: "sdr.example, www.sdr.example",
  SIGNUP_LIMIT: { limit },
};
let db: ReturnType<typeof openDatabase>;
const query = vi.fn<Query>();

function post(action = "signup", body: object = signup, target = origin, source = origin) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "CF-Connecting-IP": "192.0.2.8",
  });
  if (source) headers.set("Origin", source);
  return new Request(`${target}/waitlist/${action}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function credential(index: number, path: string) {
  const message = send.mock.calls[index]?.[0];
  if (!message || !("text" in message) || !message.text) throw new Error("Missing mail");
  const token = message.text.split(`${origin}/${path}#`)[1]?.slice(0, 64);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new Error("Missing private link");
  return { token };
}

beforeEach(() => {
  db = openDatabase(":memory:");
  query.mockImplementation(async (sql, ...args) => db.prepare(sql).all(...args));
  limit.mockResolvedValue({ success: true });
  siteverify.mockImplementation(async () =>
    Response.json({ success: true, hostname: "sdr.example", action: "waitlist_signup" }),
  );
  vi.stubGlobal("fetch", siteverify);
});

afterEach(() => {
  db.close();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("keeps outstanding links usable while signup, Turnstile and dispatch are offline", async () => {
  const result = await handlePublicRequest(post(), settings, query);
  expect(await result.json()).toEqual({ data: { accepted: true } });
  expect(limit).toHaveBeenCalledWith({ key: "192.0.2.8" });
  expect(send).not.toHaveBeenCalled();
  const paused = { ...settings, WAITLIST_INTAKE: "false", TURNSTILE_SECRET: undefined };
  await runMaintenance(paused, query);
  const verify = credential(0, "verify");
  const offline = { ...paused, WAITLIST_DISPATCH: "false", EMAIL: undefined };
  const confirm = await handlePublicRequest(post("verify", verify), offline, query);
  expect(await confirm.json()).toEqual({ data: { status: "joined" } });
  await runMaintenance(offline, query);
  expect(send).toHaveBeenCalledOnce();
  await runMaintenance(paused, query);
  const leave = credential(1, "unsubscribe");
  const remove = await handlePublicRequest(post("unsubscribe", leave), offline, query);
  expect(remove.status).toBe(204);
  expect(db.prepare("SELECT * FROM waitlist").all()).toEqual([]);
  expect(siteverify).toHaveBeenCalledOnce();
  expect(limit).toHaveBeenCalledTimes(3);
});

it.each(["signup", "verify", "unsubscribe"])(
  "rejects untrusted origins before %s",
  async (action) => {
    const forged = post(action);
    forged.headers.set("Host", "other.example");
    for (const request of [
      forged,
      post(action, {}, origin, ""),
      post(action, {}, origin, "null"),
      post(action, {}, origin, "https://www.sdr.example"),
      post(action, {}, "https://other.example"),
      post(action, {}, "https://other.example", "https://other.example"),
      post(action, {}, "http://localhost:5173", "http://localhost:5173"),
    ]) {
      expect((await handlePublicRequest(request, settings, query)).status).toBe(403);
    }
    for (const value of [
      "",
      `${origin}/`,
      `${origin}:443`,
      `${origin}/path`,
      "https://localhost",
      "https://sub.localhost",
      "http://sdr.example",
      "https://127.0.0.1",
    ]) {
      const env = { ...settings, WAITLIST_ORIGIN: value };
      expect((await handlePublicRequest(post(action), env, query)).status).toBe(403);
      expect(canSend(env)).toBe(false);
    }
    expect(limit).not.toHaveBeenCalled();
    expect(siteverify).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
  },
);

it("fails closed on pauses and incomplete configuration before consuming a token", async () => {
  for (const override of [
    { WAITLIST_INTAKE: undefined },
    { WAITLIST_INTAKE: "false" },
    { WAITLIST_INTAKE: "TRUE" },
    { WAITLIST_DISPATCH: undefined },
    { WAITLIST_DISPATCH: "false" },
    { EMAIL: undefined },
    { EMAIL_FROM: "" },
    { EMAIL_FROM: "other@example.test" },
    { SIGNUP_LIMIT: undefined },
    { TURNSTILE_SECRET: undefined },
    { TURNSTILE_SECRET: "2x0000000000000000000000000000000AA" },
    { TURNSTILE_HOSTNAMES: "www.sdr.example" },
  ]) {
    const response = await handlePublicRequest(post(), { ...settings, ...override }, query);
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).not.toMatch(/reader@|synthetic|WAITLIST/);
  }
  expect((await handlePublicRequest(post(), settings, undefined)).status).toBe(503);
  expect(siteverify).not.toHaveBeenCalled();
  expect(query).not.toHaveBeenCalled();
});

it("rate limits before Siteverify and rejects a challenge from another listed host", async () => {
  limit.mockResolvedValueOnce({ success: false });
  expect((await handlePublicRequest(post(), settings, query)).status).toBe(429);
  expect(siteverify).not.toHaveBeenCalled();
  siteverify.mockResolvedValueOnce(
    Response.json({ success: true, hostname: "www.sdr.example", action: "waitlist_signup" }),
  );
  expect((await handlePublicRequest(post(), settings, query)).status).toBe(403);
  expect(query).not.toHaveBeenCalled();
});

it("continues retention during a dispatch pause and reports a broken mail binding", async () => {
  await requestVerification(query, email, 0);
  await runMaintenance({ ...settings, WAITLIST_DISPATCH: "false" }, query);
  expect(db.prepare("SELECT * FROM waitlist_requests").all()).toEqual([]);
  await requestVerification(query, email);
  await runMaintenance({ ...settings, WAITLIST_DISPATCH: undefined }, query);
  expect(send).not.toHaveBeenCalled();
  await expect(runMaintenance({ ...settings, EMAIL: undefined }, query)).rejects.toThrow();
  expect(db.prepare("SELECT delivery, attempts FROM waitlist_requests").get()).toEqual({
    delivery: "queued",
    attempts: 0,
  });
  expect(send).not.toHaveBeenCalled();
});

it("resumes abandoned verification work once and skips links that expired while paused", async () => {
  const day = 86_400_000;
  const claimedAt = day - 120_000;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(claimedAt);
  await requestVerification(query, "expired@example.test", 0);
  await requestVerification(query, email, claimedAt);
  const expiring = await claimVerification(query, Date.now);
  const recoverable = await claimVerification(query, Date.now);
  if (!expiring || !recoverable) throw new Error("Missing verification claims");

  const dispatchOnly = { ...settings, WAITLIST_INTAKE: "false" };
  vi.setSystemTime(day);
  await runMaintenance({ ...dispatchOnly, WAITLIST_DISPATCH: "false" }, query);
  expect(send).not.toHaveBeenCalled();
  const states = db.prepare(
    "SELECT delivery, attempts, expires_at FROM waitlist_requests ORDER BY expires_at",
  );
  expect(states.all()).toEqual([
    { delivery: "sending", attempts: 1, expires_at: day },
    { delivery: "sending", attempts: 1, expires_at: claimedAt + day },
  ]);

  await runMaintenance(dispatchOnly, query);
  await finishVerification(query, recoverable, "retry", day + 1);
  vi.setSystemTime(day + 120_000);
  await runMaintenance(dispatchOnly, query);
  expect(send).toHaveBeenCalledOnce();
  expect(states.all()).toEqual([
    { delivery: "failed", attempts: 1, expires_at: day },
    { delivery: "sent", attempts: 2, expires_at: claimedAt + day },
  ]);
  const verify = (body: object) => handlePublicRequest(post("verify", body), dispatchOnly, query);
  const stale = await verify({ token: recoverable.token });
  expect(await stale.json()).toEqual({ data: { status: "invalid" } });
  const current = await verify(credential(0, "verify"));
  expect(await current.json()).toEqual({ data: { status: "joined" } });
});

it("allows admin search and removal but prevents mail requests while dispatch is paused", async () => {
  const actor = "user_admin";
  const allowed = canSend({ ...settings, WAITLIST_DISPATCH: "false" });
  const review = (command: unknown) => reviewWaitlist(query, command, Date.now(), allowed);
  for (const action of ["add", "invite"]) {
    await expect(review({ action, email, actor })).rejects.toThrow();
  }
  await reviewWaitlist(query, { action: "invite", email, actor }, 0);
  const filter = { after: 0, search: "", status: "all", invitation: "all" };
  expect(await review({ action: "search", filter })).toMatchObject({ totals: { pending: 1 } });
  await expect(review({ action: "resend", id: 1, actor })).rejects.toThrow();
  expect(await review({ action: "remove", id: 1, actor })).toBe("ok");
  expect(db.prepare("SELECT * FROM waitlist_requests").all()).toEqual([]);
});

describe("staging signup diagnostics", () => {
  const header = "X-Waitlist-Diagnostic";
  const hostname = "staging.sdr.staleco.com";
  const target = `https://${hostname}`;
  const staging = {
    ...settings,
    WAITLIST_ORIGIN: target,
    TURNSTILE_HOSTNAMES: hostname,
    WAITLIST_DIAGNOSTICS: "true",
  };
  const request = () => post("signup", signup, target, target);
  const verified = () => Response.json({ success: true, hostname, action: "waitlist_signup" });

  async function check(response: Response, reason: string | null) {
    expect(response.status).toBe(503);
    expect(response.headers.get(header)).toBe(reason);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      error: { code: "unavailable", message: "Could not confirm request" },
    });
  }

  it("distinguishes binding failures and paused or incomplete signup settings", async () => {
    await check(await handlePublicRequest(request(), staging, undefined), "database_binding");
    for (const [override, reason] of [
      [{ SIGNUP_LIMIT: undefined }, "rate_limiter"],
      [{ WAITLIST_INTAKE: "false" }, "intake_disabled"],
      [{ WAITLIST_DISPATCH: "false" }, "dispatch_unavailable"],
      [{ EMAIL: undefined }, "dispatch_unavailable"],
      [{ TURNSTILE_SECRET: undefined }, "turnstile_config"],
      [{ TURNSTILE_HOSTNAMES: "other.example" }, "turnstile_config"],
    ] as const) {
      await check(await handlePublicRequest(request(), { ...staging, ...override }, query), reason);
    }
    expect(siteverify).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
  });

  it("returns only fixed categories, never provider or storage details", async () => {
    const failure = new Error(`SQL ${email} synthetic-token ${settings.TURNSTILE_SECRET}`);
    const submit = () => handlePublicRequest(request(), staging, query);
    limit.mockRejectedValueOnce(failure);
    await check(await submit(), "rate_limiter");
    siteverify.mockResolvedValueOnce(
      Response.json({ success: false, "error-codes": ["invalid-input-secret", failure.message] }),
    );
    await check(await submit(), "turnstile_invalid_secret");
    siteverify.mockRejectedValueOnce(failure);
    await check(await submit(), "turnstile_unavailable");
    expect(query).not.toHaveBeenCalled();
    siteverify.mockResolvedValueOnce(verified());
    query.mockRejectedValueOnce(failure);
    await check(await submit(), "database_write");
    const consumed = request();
    await consumed.text();
    await check(await handlePublicRequest(consumed, staging, query), "unexpected");
  });

  it("identifies the request deadline without starting a write", async () => {
    vi.useFakeTimers();
    siteverify.mockImplementationOnce(() => new Promise(() => {}));
    const pending = handlePublicRequest(request(), staging, query);
    await vi.advanceTimersByTimeAsync(6000);
    await check(await pending, "timeout");
    expect(query).not.toHaveBeenCalled();
  });

  it("requires explicit opt-in and the exact staging signup even on early failures", async () => {
    for (const flag of [undefined, "false", "TRUE"]) {
      const env = { ...staging, WAITLIST_DIAGNOSTICS: flag };
      await check(await handlePublicRequest(request(), env, undefined), null);
    }
    const live = "https://sdr.staleco.com";
    const production = {
      ...staging,
      WAITLIST_ORIGIN: live,
      TURNSTILE_HOSTNAMES: "sdr.staleco.com",
    };
    const liveRequest = post("signup", signup, live, live);
    const rejection = { success: false, "error-codes": ["invalid-input-secret"] };
    siteverify.mockResolvedValueOnce(Response.json(rejection));
    await check(await handlePublicRequest(liveRequest, production, query), null);
    expect(query).not.toHaveBeenCalled();
    const forged = request();
    forged.headers.set("Host", "other.example");
    for (const req of [
      forged,
      post("signup", signup, target, live),
      post("signup", signup, live, target),
      post("signup?debug=true", signup, target, target),
      post("verify", {}, target, target),
      post("unsubscribe", {}, target, target),
      new Request(`${target}/waitlist/signup`, { headers: { Origin: target } }),
    ]) {
      await check(await handlePublicRequest(req, staging, undefined), null);
    }
  });

  it("omits diagnostics for success, rejected challenges and ordinary throttling", async () => {
    limit.mockResolvedValueOnce({ success: false });
    const denied = { success: false, "error-codes": ["invalid-input-response"] };
    siteverify.mockResolvedValueOnce(Response.json(denied));
    siteverify.mockResolvedValueOnce(verified());
    for (const status of [429, 403, 200]) {
      const response = await handlePublicRequest(request(), staging, query);
      expect(response.status).toBe(status);
      expect(response.headers.has(header)).toBe(false);
    }
  });
});
