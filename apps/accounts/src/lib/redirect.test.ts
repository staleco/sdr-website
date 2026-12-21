import { describe, expect, it } from "vitest";
import { allowedRedirectOrigins, resolveDashboardUrl, resolveSafeRedirectUrl } from "./redirect";

describe("resolveSafeRedirectUrl", () => {
  const config = {
    dashboardUrl: "https://dashboard.sdr.example",
    adminUrl: "https://admin.sdr.example",
  };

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
