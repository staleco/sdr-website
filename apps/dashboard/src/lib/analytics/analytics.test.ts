import type { DashboardAnalyticsEvent } from "@staleco/sdr-api-client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDashboardAnalytics } from "./controller";
import {
  DASHBOARD_ANALYTICS_DURATION_MS,
  DASHBOARD_ANALYTICS_PREFERENCE_KEY,
  type PreferenceStorage,
  createDashboardAnalyticsPreferences,
} from "./preferences";

function memoryStorage(initial: Record<string, string> = {}): PreferenceStorage {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("dashboard analytics preferences & controller", () => {
  it("defaults to unknown, persists opt-in for 90 days, expires, and supports withdrawal", () => {
    let now = 1_800_000_000_000;
    const storage = memoryStorage();
    const prefs = createDashboardAnalyticsPreferences({ storage, now: () => now });

    expect(prefs.read()).toEqual({ state: "unknown" });
    const granted = prefs.grant();
    expect(granted).toEqual({ state: "granted", expiresAt: now + DASHBOARD_ANALYTICS_DURATION_MS });
    expect(prefs.read()).toEqual(granted);

    now += DASHBOARD_ANALYTICS_DURATION_MS + 1;
    expect(prefs.read()).toEqual({ state: "expired" });
    expect(storage.getItem(DASHBOARD_ANALYTICS_PREFERENCE_KEY)).toBeNull();

    prefs.grant();
    expect(prefs.withdraw()).toEqual({ state: "withdrawn" });
    expect(prefs.read()).toEqual({ state: "withdrawn" });
  });

  it("reports unavailable when browser storage blocks writes", () => {
    const blocked: PreferenceStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {},
    };
    const prefs = createDashboardAnalyticsPreferences({ storage: blocked });
    expect(prefs.grant()).toEqual({ state: "unavailable" });
    expect(prefs.read()).toEqual({ state: "unavailable" });
  });

  it("sends approved events only after opt-in, deduplicates views/exposures, and aborts on disposal", async () => {
    const sent: DashboardAnalyticsEvent[] = [];
    let pendingSignal: AbortSignal | undefined;
    const send = vi.fn(async (event: DashboardAnalyticsEvent, signal: AbortSignal) => {
      pendingSignal = signal;
      sent.push(event);
    });
    const analytics = createDashboardAnalytics({ enabled: true, send });

    await expect(analytics.trackQuickConnectViewed()).resolves.toBe("skipped");
    await expect(analytics.trackQuickConnectSelected("cli")).resolves.toBe("skipped");
    expect(send).not.toHaveBeenCalled();

    analytics.setConsent({ state: "granted", expiresAt: Date.now() + 60_000 });
    await expect(analytics.trackQuickConnectViewed()).resolves.toBe("sent");
    await expect(analytics.trackQuickConnectViewed()).resolves.toBe("skipped");
    await expect(analytics.trackQuickConnectSelected("mcp")).resolves.toBe("sent");
    await expect(
      analytics.trackExperimentExposed("quick_connect_order", "cli_first"),
    ).resolves.toBe("sent");
    await expect(
      analytics.trackExperimentExposed("quick_connect_order", "cli_first"),
    ).resolves.toBe("skipped");
    await expect(analytics.trackExperimentExposed("unreviewed", "a")).resolves.toBe("skipped");

    expect(sent.map((e) => e.name)).toEqual([
      "quick_connect_viewed",
      "quick_connect_selected",
      "experiment_exposed",
    ]);

    let finishSlow = () => {};
    send.mockImplementationOnce(
      (_event, signal) =>
        new Promise<void>((resolve) => {
          pendingSignal = signal;
          finishSlow = resolve;
        }),
    );
    const inFlight = analytics.trackQuickConnectSelected("cli");
    expect(pendingSignal?.aborted).toBe(false);
    analytics.dispose();
    expect(pendingSignal?.aborted).toBe(true);
    finishSlow();
    await expect(inFlight).resolves.toBe("cancelled");
  });
});
