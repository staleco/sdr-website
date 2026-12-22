import { afterEach, describe, expect, it, vi } from "vitest";
import {
  allowedRedirectOrigins,
  publicLinks,
  resolveDashboardUrl,
  resolveSafeRedirectUrl,
} from "./redirect";

describe("resolveSafeRedirectUrl", () => {
  afterEach(() => vi.unstubAllEnvs());

  const config = {
    dashboardUrl: "https://dashboard.sdr.example",
    adminUrl: "https://admin.sdr.example",
  };

  it("limits localhost defaults to development and fails closed without a deployed dashboard", () => {
    vi.stubEnv("VITE_DASHBOARD_URL", undefined);
    vi.stubEnv("VITE_ADMIN_URL", config.adminUrl);
    expect(resolveDashboardUrl()).toBe("http://localhost:5175");
    vi.stubEnv("DEV", false);
    for (const url of [
      undefined,
      "http://dashboard.example",
      "https://localhost",
      "https://127.0.0.1",
      "https://[::1]",
    ]) {
      vi.stubEnv("VITE_DASHBOARD_URL", url);
      expect(resolveDashboardUrl()).toBeUndefined();
      expect(allowedRedirectOrigins()).toEqual([]);
      expect(resolveSafeRedirectUrl(config.adminUrl)).toBeUndefined();
    }
  });

  it("keeps redirects within the configured deployment", () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_MARKETING_URL", "http://localhost:5173");
    expect(publicLinks().marketing).toBeUndefined();
    expect(allowedRedirectOrigins({ ...config, adminUrl: "https://admin.localhost" })).toEqual([
      config.dashboardUrl,
    ]);
    expect(resolveSafeRedirectUrl("https://admin.staging.example/waitlist", config)).toBe(
      config.dashboardUrl,
    );
    expect(resolveSafeRedirectUrl(`${config.adminUrl}/waitlist`, config)).toBe(
      `${config.adminUrl}/waitlist`,
    );
  });

  it("defaults to the configured dashboard URL when no redirect is supplied", () => {
    expect(resolveSafeRedirectUrl(undefined, config)).toBe("https://dashboard.sdr.example");
    expect(resolveDashboardUrl(config.dashboardUrl)).toBe("https://dashboard.sdr.example");
  });

  it("permits allowlisted dashboard and admin origins with paths and queries", () => {
    expect(resolveSafeRedirectUrl("https://dashboard.sdr.example/keys?tab=active", config)).toBe(
      "https://dashboard.sdr.example/keys?tab=active",
    );
    expect(resolveSafeRedirectUrl("https://admin.sdr.example/waitlist", config)).toBe(
      "https://admin.sdr.example/waitlist",
    );
  });

  it("resolves safe relative paths against the dashboard origin", () => {
    expect(resolveSafeRedirectUrl("/settings", config)).toBe(
      "https://dashboard.sdr.example/settings",
    );
  });

  it("allows only configured origins in Clerk, excluding paths and invalid admin URLs", () => {
    const dashboardUrl = `${config.dashboardUrl}/portal`;
    expect(allowedRedirectOrigins({ dashboardUrl, adminUrl: `${config.adminUrl}/ops` })).toEqual([
      config.dashboardUrl,
      config.adminUrl,
    ]);
    expect(allowedRedirectOrigins({ dashboardUrl, adminUrl: "javascript:void(0)" })).toEqual([
      config.dashboardUrl,
    ]);
  });

  it.each([
    "/\\evil.example",
    "https://user@dashboard.sdr.example/",
    "https://dashboard.sdr.example.evil.example/",
    "https://admin.sdr.example:8888/",
    "http://dashboard.sdr.example/",
  ])("falls back for a misleading or untrusted redirect: %s", (target) => {
    expect(resolveSafeRedirectUrl(target, config)).toBe(config.dashboardUrl);
  });

  it("rejects untrusted origins, protocol-relative URLs, and non-HTTP schemes", () => {
    expect(resolveSafeRedirectUrl("https://evil.example/phish", config)).toBe(
      "https://dashboard.sdr.example",
    );
    expect(resolveSafeRedirectUrl("//evil.example/phish", config)).toBe(
      "https://dashboard.sdr.example",
    );
    expect(resolveSafeRedirectUrl("javascript:alert(1)", config)).toBe(
      "https://dashboard.sdr.example",
    );
  });
});
