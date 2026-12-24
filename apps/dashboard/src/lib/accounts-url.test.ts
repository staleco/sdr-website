// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  buildAccountsSignInUrl,
  dashboardSignInUrl,
  documentationUrl,
  manageUrl,
  resolveAccountsUrl,
} from "./accounts-url";

afterEach(() => vi.unstubAllEnvs());

it("rejects missing, local and insecure destinations in deployed Dashboard builds", () => {
  vi.stubEnv("DEV", false);
  for (const value of [
    undefined,
    "",
    "javascript:alert(1)",
    "https://localhost",
    "https://accounts.localhost",
    "https://127.0.0.1",
    "http://accounts.example.com",
    "https://user@accounts.example.com",
  ]) {
    vi.stubEnv("VITE_ACCOUNTS_URL", value);
    vi.stubEnv("VITE_MARKETING_URL", value);
    expect(resolveAccountsUrl()).toBeUndefined();
    expect(manageUrl("profile", "dark")).toBeUndefined();
    expect(documentationUrl()).toBeUndefined();
    expect(() => buildAccountsSignInUrl()).toThrow("Dashboard sign-in is not configured");
  }
});

it("builds Dashboard sign-in, settings management and documentation links cleanly", () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_ACCOUNTS_URL", "https://accounts.staging.sdr.staleco.com/");
  vi.stubEnv("VITE_MARKETING_URL", "https://staging.sdr.staleco.com");

  expect(resolveAccountsUrl()).toBe("https://accounts.staging.sdr.staleco.com");
  expect(documentationUrl()).toBe("https://staging.sdr.staleco.com/capabilities");

  for (const [pathname, hash, expectedHash] of [
    ["/", "", ""],
    ["/", "usage", "#usage"],
    ["/keys", "keys", "#keys"],
    ["/usage", "unknown", ""],
    ["/settings", "mfa", ""],
  ] as const) {
    const url = new URL(dashboardSignInUrl(pathname, hash));
    expect(url.origin + url.pathname).toBe("https://accounts.staging.sdr.staleco.com/sign-in");
    expect(url.searchParams.get("redirect_url")).toBe(
      `${window.location.origin}${pathname}${expectedHash}`,
    );
  }

  for (const view of [
    "profile",
    "security",
    "mfa",
    "sessions",
    "github",
    "google",
    "providers",
  ] as const) {
    expect(manageUrl(view, "light")).toBe(
      `https://accounts.staging.sdr.staleco.com/manage?view=${view}&theme=light`,
    );
  }
});
