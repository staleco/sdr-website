import type { AnalyticsConsent } from "./consent";

export const DASHBOARD_ANALYTICS_PREFERENCE_KEY = "sdr.dashboard.analytics.consent.v1";
export const DASHBOARD_ANALYTICS_DURATION_MS = 90 * 24 * 60 * 60 * 1000;
export const DASHBOARD_ANALYTICS_POLICY_VERSION = 1;
const WRITE_PROBE = `${DASHBOARD_ANALYTICS_PREFERENCE_KEY}.probe`;

export interface PreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface AnalyticsPreferenceOptions {
  readonly storage?: PreferenceStorage | null;
  readonly now?: () => number;
}

type Decision = "granted" | "refused" | "withdrawn";

interface StoredPreference {
  readonly state: Decision;
  readonly policyVersion: number;
  readonly expiresAt: number;
}

function defaultStorage(): PreferenceStorage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function parsePreference(raw: string): StoredPreference | undefined {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!value || typeof value !== "object" || Object.keys(value).length !== 3) return;
  if (!("state" in value && "policyVersion" in value && "expiresAt" in value)) return;
  const { state, policyVersion, expiresAt } = value;
  if (state !== "granted" && state !== "refused" && state !== "withdrawn") return;
  if (policyVersion !== DASHBOARD_ANALYTICS_POLICY_VERSION) return;
  if (typeof expiresAt !== "number" || !Number.isSafeInteger(expiresAt) || expiresAt <= 0) return;
  return { state, policyVersion, expiresAt };
}

function canRestore(storage: PreferenceStorage, raw: string) {
  storage.setItem(WRITE_PROBE, "");
  const writable = storage.getItem(WRITE_PROBE) === "";
  storage.removeItem(WRITE_PROBE);
  return writable && storage.getItem(DASHBOARD_ANALYTICS_PREFERENCE_KEY) === raw;
}

export function createDashboardAnalyticsPreferences(options: AnalyticsPreferenceOptions = {}) {
  const getStorage = () => (options.storage === undefined ? defaultStorage() : options.storage);
  const now = options.now ?? Date.now;
  let failedSave = false;

  function read(): AnalyticsConsent {
    const storage = getStorage();
    if (!storage || failedSave) return { state: "unavailable" };
    try {
      const raw = storage.getItem(DASHBOARD_ANALYTICS_PREFERENCE_KEY);
      if (raw === null) return { state: "unknown" };
      const saved = parsePreference(raw);
      const time = now();
      if (!saved || saved.expiresAt > time + DASHBOARD_ANALYTICS_DURATION_MS) {
        storage.removeItem(DASHBOARD_ANALYTICS_PREFERENCE_KEY);
        return { state: "unknown" };
      }
      if (saved.expiresAt <= time) {
        storage.removeItem(DASHBOARD_ANALYTICS_PREFERENCE_KEY);
        return { state: "expired" };
      }
      if (saved.state !== "granted") return { state: saved.state };
      if (!canRestore(storage, raw)) return { state: "unavailable" };
      return { state: "granted", expiresAt: saved.expiresAt };
    } catch {
      return { state: "unavailable" };
    }
  }

  function save(state: Decision): AnalyticsConsent {
    const storage = getStorage();
    failedSave = true;
    if (!storage) return { state: "unavailable" };
    const expiresAt = now() + DASHBOARD_ANALYTICS_DURATION_MS;
    const raw = JSON.stringify({
      state,
      policyVersion: DASHBOARD_ANALYTICS_POLICY_VERSION,
      expiresAt,
    });
    try {
      storage.setItem(DASHBOARD_ANALYTICS_PREFERENCE_KEY, raw);
      if (storage.getItem(DASHBOARD_ANALYTICS_PREFERENCE_KEY) === raw) {
        failedSave = false;
        return state === "granted" ? { state, expiresAt } : { state };
      }
    } catch {
      // Storage quota or restriction may still allow removing an earlier grant.
    }
    try {
      storage.removeItem(DASHBOARD_ANALYTICS_PREFERENCE_KEY);
    } catch {
      // Keep store locked off until a new choice succeeds.
    }
    return { state: "unavailable" };
  }

  return {
    read,
    grant: () => save("granted"),
    refuse: () => save("refused"),
    withdraw: () => save("withdrawn"),
  };
}

export type DashboardAnalyticsPreferences = ReturnType<typeof createDashboardAnalyticsPreferences>;
