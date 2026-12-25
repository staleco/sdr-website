import { describe, expect, it } from "vitest";
import {
  buildCsp,
  clerkFapiOrigin,
  postHogIngestOrigin,
  renderAssetHeaders,
} from "./security-headers.ts";

describe("security-headers", () => {
  it("extracts valid HTTPS Clerk FAPI origins and rejects malformed publishable keys", () => {
    expect(clerkFapiOrigin(`pk_live_${btoa("clerk.staleco.com$")}`)).toBe(
      "https://clerk.staleco.com",
    );
    expect(clerkFapiOrigin(`pk_test_${btoa("clerk.staging.sdr.staleco.com$")}`)).toBe(
      "https://clerk.staging.sdr.staleco.com",
    );
    for (const invalid of [
      undefined,
      "",
      "pk_test_notbase64***",
      `pk_test_${btoa("clerk.example.com")}`,
      `pk_test_${btoa("clerk.localhost$")}`,
      `pk_test_${btoa("evil.com/path$")}`,
      `sk_test_${btoa("clerk.example.com$")}`,
    ]) {
      expect(clerkFapiOrigin(invalid)).toBeUndefined();
    }
  });

  it("includes Turnstile and PostHog in Marketing CSP only when explicitly enabled", () => {
    const off = buildCsp("marketing", {});
    expect(off).toContain("script-src 'self';");
    expect(off).toContain("connect-src 'self';");
    expect(off).toContain("frame-src 'none';");
    expect(off).toContain("style-src-elem 'self' https://fonts.googleapis.com;");
    expect(off).toContain("img-src 'self' data:;");
    expect(off).not.toContain("challenges.cloudflare.com");
    expect(off).not.toContain("posthog.com");
    expect(off).not.toContain("unsafe-eval");

    const on = buildCsp("marketing", {
      VITE_WAITLIST_INTAKE: "true",
      VITE_WAITLIST_ANALYTICS: "true",
      VITE_POSTHOG_REGION: "eu",
    });
    expect(on).toContain("script-src 'self' https://challenges.cloudflare.com;");
    expect(on).toContain("frame-src https://challenges.cloudflare.com;");
    expect(on).toContain("connect-src 'self' https://eu.i.posthog.com;");
    expect(on).not.toContain("us.i.posthog.com");
  });

  it("validates PostHog region selection strictly", () => {
    expect(
      postHogIngestOrigin({ VITE_WAITLIST_ANALYTICS: "false", VITE_POSTHOG_REGION: "us" }),
    ).toBeUndefined();
    expect(
      postHogIngestOrigin({ VITE_WAITLIST_ANALYTICS: "true", VITE_POSTHOG_REGION: "ap" }),
    ).toBeUndefined();
    expect(
      postHogIngestOrigin({ VITE_WAITLIST_ANALYTICS: "true", VITE_POSTHOG_REGION: "us" }),
    ).toBe("https://us.i.posthog.com");
  });

  it("scopes Clerk FAPI hosts and blob image support per authenticated app", () => {
    const key = `pk_test_${btoa("clerk.staging.sdr.staleco.com$")}`;
    const accountsCsp = buildCsp("accounts", { VITE_CLERK_PUBLISHABLE_KEY: key });
    const dashboardCsp = buildCsp("dashboard", { VITE_CLERK_PUBLISHABLE_KEY: key });
    const adminCsp = buildCsp("admin", { VITE_CLERK_PUBLISHABLE_KEY: key });

    for (const csp of [accountsCsp, dashboardCsp, adminCsp]) {
      expect(csp).toContain("https://clerk.staging.sdr.staleco.com");
      expect(csp).toContain("https://*.protect.clerk.com:*");
      expect(csp).toContain("worker-src 'self' blob:");
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).not.toContain("clerk.accounts.dev");
      expect(csp).not.toContain("unsafe-eval");
    }

    expect(accountsCsp).toContain("img-src 'self' data: blob: https://img.clerk.com");
    expect(dashboardCsp).toContain("img-src 'self' data: https://img.clerk.com");
    expect(adminCsp).toContain("img-src 'self' data: https://img.clerk.com");
  });

  it("renders valid Cloudflare _headers rules within line limits and detaches referrer on private marketing routes", () => {
    for (const app of ["marketing", "accounts", "dashboard", "admin"] as const) {
      const output = renderAssetHeaders(app, {
        VITE_WAITLIST_INTAKE: "true",
        VITE_WAITLIST_ANALYTICS: "true",
        VITE_POSTHOG_REGION: "eu",
        VITE_CLERK_PUBLISHABLE_KEY: `pk_test_${btoa("clerk.staging.sdr.staleco.com$")}`,
      });
      const lines = output.trimEnd().split("\n");
      const rules = lines.filter((line) => line.startsWith("/"));
      expect(rules.length).toBeLessThanOrEqual(100);
      for (const line of lines) {
        expect(line.length).toBeLessThanOrEqual(2000);
      }
      expect(output).toContain("X-Content-Type-Options: nosniff");
      expect(output).toContain("X-Frame-Options: DENY");
      expect(output).toContain(
        "Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()",
      );
    }

    const marketingHeaders = renderAssetHeaders("marketing");
    expect(marketingHeaders).toContain(
      "/verify\n  ! Referrer-Policy\n  Referrer-Policy: no-referrer",
    );
    expect(marketingHeaders).toContain(
      "/unsubscribe\n  ! Referrer-Policy\n  Referrer-Policy: no-referrer",
    );
  });
});
