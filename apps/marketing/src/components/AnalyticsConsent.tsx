import { Button } from "@staleco/sdr-components";
import { useEffect, useState } from "react";
import type { AnalyticsConsent as AnalyticsConsentState } from "../lib/analytics/consent";
import {
  ANALYTICS_PREFERENCE_KEY,
  type AnalyticsPreferences,
  createAnalyticsPreferences,
} from "../lib/analytics/preferences";
import styles from "./AnalyticsConsent.module.css";

export interface AnalyticsConsentProps {
  readonly preferences?: AnalyticsPreferences;
  readonly showNoticeLink?: boolean;
}

function statusCopy(consent: AnalyticsConsentState): string {
  switch (consent.state) {
    case "granted":
      return `Analytics allowed until ${new Date(consent.expiresAt).toLocaleString()}.`;
    case "refused":
      return "Analytics declined. Optional analytics is off.";
    case "withdrawn":
      return "Consent withdrawn. Optional analytics is off.";
    case "expired":
      return "Your analytics preference expired. Optional analytics is off.";
    case "unknown":
      return "No choice saved. Optional analytics is off.";
    case "unavailable":
      return "We couldn’t verify your choice. Analytics is off for this visit. Check browser storage or clear site data to remove a previous choice.";
  }
}

function usePreference(preferences?: AnalyticsPreferences) {
  const [store] = useState(() => preferences ?? createAnalyticsPreferences());
  const [consent, setConsent] = useState<AnalyticsConsentState>({ state: "unknown" });
  useEffect(() => {
    const refresh = () => setConsent(store.read());
    const onStorage = (event: StorageEvent) => {
      if (event.key === ANALYTICS_PREFERENCE_KEY || event.key === null) refresh();
    };
    refresh();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refresh);
    };
  }, [store]);

  useEffect(() => {
    if (consent.state !== "granted") return;
    const remaining = consent.expiresAt - Date.now();
    const timer = setTimeout(() => setConsent(store.read()), Math.min(remaining, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [store, consent]);
  return { consent, setConsent, store };
}

function PreferenceActions({ consent, setConsent, store }: ReturnType<typeof usePreference>) {
  if (consent.state === "granted") {
    return (
      <Button variant="outline" onClick={() => setConsent(store.withdraw())}>
        Withdraw consent
      </Button>
    );
  }
  if (consent.state === "unavailable") {
    return (
      <Button variant="outline" onClick={() => setConsent(store.refuse())}>
        Retry saving analytics off
      </Button>
    );
  }
  return (
    <>
      <Button variant="outline" onClick={() => setConsent(store.grant())}>
        Allow analytics
      </Button>
      <Button variant="outline" onClick={() => setConsent(store.refuse())}>
        Decline analytics
      </Button>
    </>
  );
}

export function AnalyticsConsent({ preferences, showNoticeLink = true }: AnalyticsConsentProps) {
  const preference = usePreference(preferences);

  return (
    <section className={styles.panel} aria-labelledby="analytics-preferences-heading">
      <div className={styles.copy}>
        <h2 id="analytics-preferences-heading" className={styles.heading}>
          Analytics preferences
        </h2>
        <p className={styles.body}>
          May we use PostHog to count public page views and clicks to our docs? We remember your
          choice for up to 90 days in this browser and never link your visit to an account.
        </p>
        {showNoticeLink && (
          <a href="/privacy" className={styles.link}>
            Read the privacy notice
          </a>
        )}
      </div>

      <div className={styles.controls}>
        <output aria-live="polite" className={styles.status}>
          {statusCopy(preference.consent)}
        </output>
        <div className={styles.actions}>
          <PreferenceActions {...preference} />
        </div>
      </div>
    </section>
  );
}
