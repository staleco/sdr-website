import { describe, expect, it, vi } from "vitest";
import {
  ANALYTICS_CONSENT_DURATION_MS,
  ANALYTICS_POLICY_VERSION,
  ANALYTICS_PREFERENCE_KEY,
  type PreferenceStorage,
  createAnalyticsPreferences,
} from "./preferences";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: PreferenceStorage = {
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      data.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      data.delete(key);
    }),
  };
  return { storage, data };
}

function parseStored(storage: PreferenceStorage) {
  const raw = storage.getItem(ANALYTICS_PREFERENCE_KEY);
  expect(raw).not.toBeNull();
  return JSON.parse(raw ?? "null") as unknown;
}

describe("analytics preferences", () => {
  it("defaults to unknown without writing storage", () => {
    const { storage } = memoryStorage();
    const preferences = createAnalyticsPreferences({ storage, now: () => 1_000 });

    expect(preferences.read()).toEqual({ state: "unknown" });
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(preferences.withdraw()).toEqual({ state: "withdrawn" });
  });

  it("persists only the decision, policy version and 90-day expiry", () => {
    const { storage } = memoryStorage();
    const now = 1_700_000_000_000;
    const preferences = createAnalyticsPreferences({ storage, now: () => now });

    const consent = preferences.grant();
    expect(consent).toEqual({
      state: "granted",
      expiresAt: now + 90 * 86_400_000,
    });
    expect(parseStored(storage)).toEqual({ ...consent, policyVersion: ANALYTICS_POLICY_VERSION });
    expect(preferences.read()).toEqual(consent);
  });

  it.each(["grant", "refuse", "withdraw"] as const)("expires %s after 90 days", (decision) => {
    const { storage } = memoryStorage();
    let now = 1_000;
    const options = { storage, now: () => now };
    const preferences = createAnalyticsPreferences(options);
    preferences.grant();
    const choice = preferences[decision]();

    now += ANALYTICS_CONSENT_DURATION_MS - 1;
    expect(createAnalyticsPreferences(options).read()).toEqual(choice);
    now++;
    expect(preferences.read()).toEqual({ state: "expired" });
    expect(storage.getItem(ANALYTICS_PREFERENCE_KEY)).toBeNull();
  });

  it.each([
    ["invalid JSON", "not-json"],
    ["null", "null"],
    ["an array", "[]"],
    ["an unknown state", JSON.stringify({ state: "accepted" })],
    ["legacy grant", JSON.stringify({ state: "granted", expiresAt: 2000 })],
    ["different policy", JSON.stringify({ state: "granted", policyVersion: 0, expiresAt: 2000 })],
    ["excessive expiry", JSON.stringify({ state: "granted", policyVersion: 1, expiresAt: 9e12 })],
    [
      "extra fields",
      JSON.stringify({ state: "granted", policyVersion: 1, expiresAt: 2000, id: "synthetic" }),
    ],
    ["a missing expiry", JSON.stringify({ state: "granted" })],
    [
      "a non-integer expiry",
      JSON.stringify({ state: "granted", policyVersion: 1, expiresAt: 1.5 }),
    ],
    ["a non-positive expiry", JSON.stringify({ state: "granted", policyVersion: 1, expiresAt: 0 })],
  ])("rejects stored preference with %s", (_label, value) => {
    const { storage } = memoryStorage({ [ANALYTICS_PREFERENCE_KEY]: value });
    const preferences = createAnalyticsPreferences({ storage, now: () => 1_000 });

    expect(preferences.read()).toEqual({ state: "unknown" });
    expect(storage.getItem(ANALYTICS_PREFERENCE_KEY)).toBeNull();
  });

  it("never grants permission when storage is missing or inaccessible", () => {
    const blocked: PreferenceStorage = {
      getItem: () => {
        throw new Error("synthetic get failure");
      },
      setItem: () => {
        throw new Error("synthetic set failure");
      },
      removeItem: () => {
        throw new Error("synthetic remove failure");
      },
    };
    for (const storage of [null, blocked]) {
      const preferences = createAnalyticsPreferences({ storage });
      expect(preferences.read().state).toBe("unavailable");
      expect(preferences.grant().state).toBe("unavailable");
      expect(preferences.withdraw().state).toBe("unavailable");
    }
  });

  it("does not accept an unconfirmed write", () => {
    const { storage } = memoryStorage();
    storage.setItem = () => {};
    expect(createAnalyticsPreferences({ storage }).grant().state).toBe("unavailable");
  });

  it("removes an old grant when the browser cannot save a withdrawal", () => {
    const { storage, data } = memoryStorage();
    const prefs = createAnalyticsPreferences({ storage });
    prefs.grant();
    storage.setItem = () => {
      throw new Error("quota");
    };
    expect(prefs.withdraw().state).toBe("unavailable");
    expect(data.has(ANALYTICS_PREFERENCE_KEY)).toBe(false);
    expect(createAnalyticsPreferences({ storage }).read().state).toBe("unknown");
  });

  it("rejects a stale grant after failed withdrawal even on a read-only reload", () => {
    const { storage } = memoryStorage();
    const prefs = createAnalyticsPreferences({ storage });
    prefs.grant();
    const fail = () => {
      throw new Error("read-only");
    };
    const write = vi.spyOn(storage, "setItem").mockImplementation(fail);
    const remove = vi.spyOn(storage, "removeItem").mockImplementation(fail);
    expect(prefs.withdraw().state).toBe("unavailable");
    expect(createAnalyticsPreferences({ storage }).read().state).toBe("unavailable");
    write.mockRestore();
    remove.mockRestore();
    expect(prefs.read().state).toBe("unavailable");
    expect(prefs.refuse().state).toBe("refused");
    expect(createAnalyticsPreferences({ storage }).read()).toEqual({
      state: "refused",
    });
  });
});
