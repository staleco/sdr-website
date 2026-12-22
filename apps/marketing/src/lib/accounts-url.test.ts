import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAccountsHref, resolveAccountsUrl } from "./accounts-url";

describe("accounts-url", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("only links to configured HTTPS accounts hosts in deployed builds", () => {
    vi.stubEnv("DEV", false);
    for (const base of [
      undefined,
      "http://localhost:5174",
      "https://127.0.0.1",
      "https://accounts.localhost",
      "http://accounts.example",
      "https://user@accounts.example",
    ]) {
      vi.stubEnv("VITE_ACCOUNTS_URL", base);
      expect(buildAccountsHref("/sign-in")).toBeUndefined();
      expect(buildAccountsHref("/")).toBeUndefined();
    }
    vi.stubEnv("VITE_ACCOUNTS_URL", "https://accounts.staging.example");
    expect(buildAccountsHref("/sign-in")).toBe("https://accounts.staging.example/sign-in");
  });

  it("falls back to localhost:5174 when unset or invalid", () => {
    expect(resolveAccountsUrl(undefined)).toBe("http://localhost:5174");
    expect(resolveAccountsUrl("")).toBe("http://localhost:5174");
    expect(resolveAccountsUrl("javascript:alert(1)")).toBe("http://localhost:5174");
    expect(resolveAccountsUrl("not-a-url")).toBe("http://localhost:5174");
  });

  it("normalizes valid http/https origins and builds route hrefs", () => {
    expect(resolveAccountsUrl("https://accounts.sdr.example///")).toBe(
      "https://accounts.sdr.example",
    );
    expect(buildAccountsHref("/sign-in", "https://accounts.sdr.example/")).toBe(
      "https://accounts.sdr.example/sign-in",
    );
    expect(buildAccountsHref("/", "https://accounts.sdr.example")).toBe(
      "https://accounts.sdr.example",
    );
  });
});
