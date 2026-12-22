import { Button } from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import type { AnalyticsConsent as AnalyticsConsentState } from "../lib/analytics/consent";
import { ANALYTICS_PREFERENCE_KEY, type AnalyticsPreferences } from "../lib/analytics/preferences";
import styles from "./AnalyticsConsent.module.css";

export interface AnalyticsConsentProps {
  readonly preference: ReturnType<typeof usePreference>;
  readonly banner?: boolean;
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

export function usePreference(
  store: AnalyticsPreferences,
  apply: (choice: AnalyticsConsentState) => void,
) {
  const [consent, update] = useState<AnalyticsConsentState>();
  const setConsent = useCallback(
    (choice: AnalyticsConsentState) => {
      apply(choice);
      update(choice);
    },
    [apply],
  );
  useEffect(() => {
    const refresh = () => setConsent(store.read());
    const onStorage = (event: StorageEvent) => {
      if (event.key === ANALYTICS_PREFERENCE_KEY || event.key === null) refresh();
    };
    refresh();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [store, setConsent]);

  useEffect(() => {
    if (consent?.state !== "granted") return;
    const remaining = consent.expiresAt - Date.now();
    const timer = setTimeout(() => setConsent(store.read()), Math.min(remaining, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [store, consent, setConsent]);
  return { consent, setConsent, store };
}

function PreferenceActions({ consent, setConsent, store }: ReturnType<typeof usePreference>) {
  if (consent?.state === "granted") {
    return (
      <Button variant="outline" onClick={() => setConsent(store.withdraw())}>
        Withdraw consent
      </Button>
    );
  }
  if (consent?.state === "unavailable") {
    return (
      <Button variant="outline" onClick={() => setConsent(store.refuse())}>
        Retry saving analytics off
      </Button>
    );
  }
  return (
    <>
      <Button
        variant="outline"
        aria-label="Accept analytics"
        onClick={() => setConsent(store.grant())}
      >
        Accept<span className={styles.suffix}> analytics</span>
      </Button>
      <Button
        variant="outline"
        aria-label="Reject analytics"
        onClick={() => setConsent(store.refuse())}
      >
        Reject<span className={styles.suffix}> analytics</span>
      </Button>
    </>
  );
}

export function AnalyticsConsent({ preference, banner = false }: AnalyticsConsentProps) {
  if (!preference.consent) return null;
  return (
    <section
      className={styles.panel}
      data-banner={banner}
      aria-labelledby="analytics-preferences-heading"
    >
      <div className={styles.copy}>
        <h2 id="analytics-preferences-heading" className={styles.heading}>
          {banner ? "Allow optional analytics?" : "Analytics preferences"}
        </h2>
        <p className={styles.body}>
          May we use PostHog to measure how you found SDR, which pages you visit and whether you
          join the waitlist? We never send your email. You can change your choice anytime under
          Cookies. We remember it for up to 90 days.
        </p>
      </div>
      {!banner && (
        <output aria-live="polite" className={styles.status}>
          {statusCopy(preference.consent)}
        </output>
      )}
      <div className={styles.actions}>
        <PreferenceActions {...preference} />
        <Link to={banner ? "/cookies" : "/privacy"} className={styles.link}>
          {banner ? "Cookie policy" : "Privacy policy"}
        </Link>
      </div>
    </section>
  );
}
