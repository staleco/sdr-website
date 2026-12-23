import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { waitlistSiteKey } from "./turnstile";
import { removeFromWaitlist, requestVerification, verifyEmail } from "./waitlist";

const origin = "https://sdr.example";
const staging = "https://staging.sdr.staleco.com";
const siteKey = "synthetic-public-key";
const receive = vi.fn<typeof fetch>();
const token = "ab".repeat(32);
const signal = new AbortController().signal;
const signup = () => requestVerification("reader@example.test", "synthetic-challenge", signal);

beforeEach(() => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_WAITLIST_ORIGIN", origin);
  vi.stubEnv("VITE_WAITLIST_INTAKE", "true");
  vi.stubEnv("VITE_TURNSTILE_SITE_KEY", siteKey);
  vi.stubGlobal("location", new URL(origin));
  vi.stubGlobal("fetch", receive);
});

afterEach(() => {
  receive.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([
  ["staging", staging, "same-origin"],
  ["staging", "https://sdr.staleco.com", "omit"],
  ["production", staging, "omit"],
  ["production", origin, "omit"],
  ["development", "http://localhost:5173", "omit"],
])("%s on %s uses credentials %s for all waitlist actions", async (mode, page, credentials) => {
  vi.stubEnv("MODE", mode);
  vi.stubEnv("DEV", mode === "development");
  vi.stubEnv("VITE_WAITLIST_ORIGIN", page);
  if (mode === "development") vi.stubEnv("VITE_TURNSTILE_SITE_KEY", undefined);
  vi.stubGlobal("location", new URL(page));
  if (mode !== "development") expect(waitlistSiteKey()).toBe(siteKey);
  receive
    .mockResolvedValueOnce(Response.json({ data: { accepted: true } }))
    .mockResolvedValueOnce(Response.json({ data: { status: "joined" } }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));

  expect(await signup()).toBe("submitted");
  expect(await verifyEmail(token, signal)).toBe("joined");
  expect(await removeFromWaitlist(token, signal)).toBe(true);
  for (const path of ["/waitlist/signup", "/waitlist/verify", "/waitlist/unsubscribe"]) {
    expect(receive).toHaveBeenCalledWith(
      path,
      expect.objectContaining({
        method: "POST",
        mode: "same-origin",
        credentials,
        redirect: "error",
      }),
    );
  }
});

it("does not follow login redirects or replay private actions after Access expires", async () => {
  vi.stubEnv("MODE", "staging");
  vi.stubEnv("VITE_WAITLIST_ORIGIN", staging);
  vi.stubGlobal("location", new URL(staging));
  // A redirect with redirect: "error" rejects fetch. A login page can also return HTTP 200.
  receive
    .mockRejectedValueOnce(new TypeError("Redirect blocked"))
    .mockResolvedValueOnce(new Response("Sign in", { headers: { "Content-Type": "text/html" } }))
    .mockResolvedValueOnce(new Response(null, { status: 403 }));

  expect(await signup()).toBe("unavailable");
  expect(await verifyEmail(token, signal)).toBe("error");
  expect(await removeFromWaitlist(token, signal)).toBe(false);
  expect(receive).toHaveBeenCalledTimes(3);
});

it("allows private link actions without a widget or enabled signup", async () => {
  vi.stubEnv("VITE_WAITLIST_INTAKE", "false");
  vi.stubEnv("VITE_TURNSTILE_SITE_KEY", undefined);
  expect(await signup()).toBe("unavailable");
  expect(receive).not.toHaveBeenCalled();
  receive
    .mockResolvedValueOnce(Response.json({ data: { status: "joined" } }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  expect(await verifyEmail(token, signal)).toBe("joined");
  expect(await removeFromWaitlist(token, signal)).toBe(true);
  expect(receive.mock.calls.map(([path]) => path)).toEqual([
    "/waitlist/verify",
    "/waitlist/unsubscribe",
  ]);
});

it.each([
  [staging, origin],
  [origin, undefined],
  [origin, `${origin}/`],
  [origin, `${origin}:443`],
  ["https://www.sdr.example", origin],
  ["https://sdr.example.other.test", origin],
  ["http://sdr.example", "http://sdr.example"],
  ["https://sdr.example:8443", "https://sdr.example:8443"],
  ["https://localhost", "https://localhost"],
  ["https://dev.localhost", "https://dev.localhost"],
  ["https://127.0.0.1", "https://127.0.0.1"],
])("keeps credentials and signup data off unapproved hosts (case %#)", async (page, configured) => {
  vi.stubEnv("MODE", "staging");
  vi.stubGlobal("location", new URL(page));
  vi.stubEnv("VITE_WAITLIST_ORIGIN", configured);
  expect(waitlistSiteKey()).toBeUndefined();
  expect(await signup()).toBe("unavailable");
  expect(await verifyEmail(token, signal)).toBe("error");
  expect(await removeFromWaitlist(token, signal)).toBe(false);
  expect(receive).not.toHaveBeenCalled();
});

it("rejects test widgets in production and production widgets in local development", async () => {
  for (const key of [
    "1x00000000000000000000AA",
    "2x00000000000000000000AB",
    "3x00000000000000000000FF",
  ]) {
    vi.stubEnv("VITE_TURNSTILE_SITE_KEY", key);
    expect(await signup()).toBe("unavailable");
  }
  vi.stubEnv("DEV", true);
  expect(waitlistSiteKey()).toBeUndefined();
  vi.stubGlobal("location", new URL("http://localhost:5173"));
  vi.stubEnv("VITE_TURNSTILE_SITE_KEY", siteKey);
  expect(await signup()).toBe("unavailable");
  expect(receive).not.toHaveBeenCalled();
});
