// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { buildAdminSignInUrl, resolveAccountsUrl } from "./accounts-url";

afterEach(() => vi.unstubAllEnvs());

it("rejects local and insecure accounts destinations in deployed Admin builds", () => {
  vi.stubEnv("DEV", false);
  for (const value of [
    undefined,
    "https://localhost",
    "https://accounts.localhost",
    "https://127.0.0.1",
    "http://accounts.example",
    "https://user@accounts.example",
  ]) {
    vi.stubEnv("VITE_ACCOUNTS_URL", value);
    expect(resolveAccountsUrl()).toBeUndefined();
    expect(() => buildAdminSignInUrl()).toThrow("Admin sign-in is not configured");
  }
  vi.stubEnv("VITE_ACCOUNTS_URL", "https://accounts.staging.example");
  expect(buildAdminSignInUrl()).toBe("https://accounts.staging.example/sign-in");
  expect(buildAdminSignInUrl("/")).toBe(
    `https://accounts.staging.example/sign-in?redirect_url=${encodeURIComponent(`${window.location.origin}/`)}`,
  );
  expect(buildAdminSignInUrl("/waitlist")).toBe(
    `https://accounts.staging.example/sign-in?redirect_url=${encodeURIComponent(`${window.location.origin}/waitlist`)}`,
  );
  expect(buildAdminSignInUrl("/accounts")).toBe(
    `https://accounts.staging.example/sign-in?redirect_url=${encodeURIComponent(`${window.location.origin}/accounts`)}`,
  );
  for (const path of [
    "/users",
    "//other.example",
    "/waitlist?private=1#frag",
    "/accounts?private=1#frag",
  ]) {
    expect(buildAdminSignInUrl(path)).toBe(
      `https://accounts.staging.example/sign-in?redirect_url=${encodeURIComponent(`${window.location.origin}/`)}`,
    );
  }
});
