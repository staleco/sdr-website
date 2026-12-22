export type AnalyticsConsent =
  | { readonly state: "granted"; readonly expiresAt: number }
  | { readonly state: "unknown" | "refused" | "withdrawn" | "expired" | "unavailable" };

// Browser timers cannot safely represent a delay greater than a signed 32-bit integer.
const MAX_TIMER_MS = 2_147_483_647;

export function createConsentGate() {
  let grant: { expiresAt: number; controller: AbortController } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function revoke() {
    clearTimeout(timer);
    const current = grant;
    grant = undefined;
    current?.controller.abort();
  }

  function scheduleExpiry() {
    if (!grant) return;
    const remaining = grant.expiresAt - Date.now();
    if (remaining <= 0) {
      revoke();
      return;
    }
    timer = setTimeout(scheduleExpiry, Math.min(remaining, MAX_TIMER_MS));
  }

  function setConsent(choice: AnalyticsConsent) {
    if (choice?.state !== "granted") {
      revoke();
      return;
    }

    const { expiresAt } = choice;
    if (!Number.isSafeInteger(expiresAt) || expiresAt <= Date.now()) {
      revoke();
      return;
    }
    if (grant?.expiresAt === expiresAt) return;
    revoke();
    grant = { expiresAt, controller: new AbortController() };
    scheduleExpiry();
  }

  function currentSignal() {
    // A background tab can resume before its expiry timer fires.
    if (grant && Date.now() >= grant.expiresAt) revoke();
    return grant?.controller.signal;
  }

  return { setConsent, currentSignal, revoke };
}
