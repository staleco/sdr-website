import { afterEach, describe, expect, it, vi } from "vitest";
import { createMarketingAnalytics } from "./controller";
import { discoveryProperties } from "./discovery";
import { registrationFailure } from "./events";
import { postHogSender } from "./posthog";

describe("PostHog delivery", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("reduces referring URLs, campaign tags and user agents to known categories", () => {
    const metadata = discoveryProperties(
      "?utm_source=github&utm_medium=referral&utm_campaign=early-access&utm_content=post&utm_term=mcp",
      "https://www.github.com/private?access_token=synthetic#private",
      "Android 14 Chrome/121.0 Mobile Safari/537.36",
    );
    expect(metadata).toEqual({
      utm_source: "github",
      utm_medium: "referral",
      utm_campaign: "early-access",
      utm_content: "post",
      utm_term: "mcp",
      referring_domain: "github.com",
      device_category: "mobile",
      browser_family: "chrome",
      os_family: "android",
    });
  });

  it.each([
    ["?utm_source=github&utm_source=google", "https://github.com.example.test"],
    ["?utm_term=guest%40example.test&utm_medium=secret", "https://private.github.com/"],
    ["?utm_campaign=some-user-id&utm_content=sdr_test_key", "https://guest@github.com/"],
    [`?utm_source=github&query=${"x".repeat(2048)}`, "http://127.0.0.1/"],
    ["?email=guest@example.test&token=synthetic", "unparseable"],
  ])("discards unapproved or ambiguous attribution (case %#)", (query, referrer) => {
    const output = discoveryProperties(query, referrer, "synthetic");
    expect(JSON.parse(JSON.stringify(output))).toEqual({
      device_category: "desktop",
      browser_family: "other",
      os_family: "other",
    });
  });

  it("sends a coarse failure without form data and contains provider errors", async () => {
    vi.stubEnv("VITE_WAITLIST_ANALYTICS", "true");
    vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "phc_syntheticprojecttoken");
    vi.stubEnv("VITE_POSTHOG_REGION", "us");
    const receive = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", receive);
    const send = postHogSender(() => "?utm_source=github&email=guest@example.test");
    if (!send) throw new Error("Expected configured sender");
    const analytics = createMarketingAnalytics({
      enabled: true,
      currentNavigation: () => ({ pathname: "/", id: 1 }),
      send,
    });
    analytics.setConsent({ state: "granted", expiresAt: Date.now() + 60_000 });
    const action = { ...registrationFailure("unavailable"), page: "home" } as const;
    expect(await analytics.track(action)).toBe("failed");
    analytics.dispose();
    expect(receive).toHaveBeenCalledTimes(1);
    expect(receive.mock.calls[0]?.[0]).toBe("https://us.i.posthog.com/i/v0/e/");
    const event = JSON.parse(String(receive.mock.calls[0]?.[1]?.body));
    expect(event.event).toBe("waitlist_registration_failed");
    expect(event.properties).toEqual({
      reason: "unavailable",
      source: "marketing",
      schema_version: 3,
      page: "home",
      $ip: null,
      $geoip_disable: true,
      $process_person_profile: false,
    });
  });
});
