import { afterEach, describe, expect, it, vi } from "vitest";
import { workerVerifier } from "./turnstile";

const config = {
  WAITLIST_ORIGIN: "https://sdr.example",
  TURNSTILE_SECRET: "synthetic-server-secret",
  TURNSTILE_HOSTNAMES: "sdr.example, www.sdr.example",
};
const success = { success: true, hostname: "sdr.example", action: "waitlist_signup" };
const signal = new AbortController().signal;
const token = "synthetic-widget-response";

describe("Worker Turnstile verification", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends only the token and secret, requiring the expected action and exact host", async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json(success));
    vi.stubGlobal("fetch", send);
    expect(await workerVerifier(config)?.(token, signal)).toBe("verified");
    expect(send).toHaveBeenCalledOnce();
    const call = send.mock.calls[0];
    expect(call?.[0]).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(call?.[1]).toMatchObject({ method: "POST", redirect: "manual", signal });
    expect(String(call?.[1]?.body)).toBe(
      "secret=synthetic-server-secret&response=synthetic-widget-response",
    );
  });

  it.each([301, 302, 303, 307, 308])("never follows or trusts a Siteverify %i", async (status) => {
    const response = Response.json(success, {
      status,
      headers: { Location: "https://other.example/verify" },
    });
    const send = vi.fn<typeof fetch>().mockResolvedValueOnce(response);
    vi.stubGlobal("fetch", send);
    expect(await workerVerifier(config)?.(token, signal)).toBe("unavailable");
    expect(send).toHaveBeenCalledOnce();
    expect(response.bodyUsed).toBe(false);
  });

  it.each([
    { ...success, hostname: "www.sdr.example" },
    { ...success, hostname: "other.sdr.example" },
    { ...success, action: "login" },
    { success: true, hostname: "sdr.example" },
    { success: true, hostname: "example.com" },
    { success: false, "error-codes": ["timeout-or-duplicate"] },
    { success: false, "error-codes": ["invalid-input-response"] },
  ])("rejects unrelated, expired or spent challenges (case %#)", async (result) => {
    vi.stubGlobal("fetch", async () => Response.json(result));
    expect(await workerVerifier(config)?.(token, signal)).toBe("rejected");
  });

  it.each([200, 400])("recognizes an explicit secret rejection on HTTP %i", async (status) => {
    const body = { success: false, "error-codes": ["invalid-input-secret"] };
    vi.stubGlobal("fetch", async () => Response.json(body, { status }));
    expect(await workerVerifier(config)?.(token, signal)).toBe("invalid_secret");
  });

  it("fails closed on provider outages and inconsistent replies", async () => {
    const send = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(Response.json(success, { status: 500 }))
      .mockResolvedValueOnce(new Response("<html>"))
      .mockResolvedValueOnce(Response.json({ ...success, success: "true" }))
      .mockResolvedValueOnce(Response.json({ ...success, "error-codes": ["internal-error"] }))
      .mockResolvedValueOnce(Response.json(success, { status: 400 }));
    vi.stubGlobal("fetch", send);
    const verify = workerVerifier(config);
    for (let i = 0; i < 6; i++) expect(await verify?.(token, signal)).toBe("unavailable");
  });

  it("rejects unconfigured, dummy and loopback Worker settings before dispatch", async () => {
    const send = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", send);
    for (const settings of [
      {},
      { ...config, TURNSTILE_SECRET: "" },
      { ...config, TURNSTILE_SECRET: "1x0000000000000000000000000000000AA" },
      { ...config, TURNSTILE_HOSTNAMES: "" },
      { ...config, TURNSTILE_HOSTNAMES: "sdr.example,localhost" },
      { ...config, TURNSTILE_HOSTNAMES: "127.0.0.1" },
      { ...config, TURNSTILE_HOSTNAMES: "*.sdr.example" },
      { ...config, TURNSTILE_HOSTNAMES: "other.example" },
    ]) {
      expect(workerVerifier(settings)).toBeUndefined();
    }
    expect(send).not.toHaveBeenCalled();
  });
});
