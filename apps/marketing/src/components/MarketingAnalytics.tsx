import { useRouter, useRouterState } from "@tanstack/react-router";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";
import { type Interaction, marketingPage } from "../lib/analytics/events";
import { createVisit } from "../lib/analytics/visit";
import { AnalyticsConsent, usePreference } from "./AnalyticsConsent";

type Visit = NonNullable<ReturnType<typeof createVisit>>;
const InteractionContext = createContext<((event: Interaction) => void) | undefined>(undefined);
const PreferenceContext = createContext<ReturnType<typeof usePreference> | undefined>(undefined);

export function useMarketingInteraction() {
  return useContext(InteractionContext);
}

export function CookiePreferences() {
  const preference = useContext(PreferenceContext);
  return preference ? <AnalyticsConsent preference={preference} /> : null;
}

function ActiveVisit({ visit, children }: { visit: Visit; children: ReactNode }) {
  const preference = usePreference(visit.store, visit.setConsent);
  const { consent, setConsent } = preference;
  const track = useCallback(
    (interaction: Interaction) => {
      if (!consent) return;
      const changed = visit.track(interaction, consent);
      if (changed) setConsent(changed);
    },
    [consent, visit, setConsent],
  );
  const path = useRouterState({
    select: (state) => (state.status === "idle" ? state.location.pathname : undefined),
  });
  useEffect(() => {
    window.addEventListener("pagehide", visit.dispose);
    return () => {
      window.removeEventListener("pagehide", visit.dispose);
      visit.dispose();
    };
  }, [visit]);
  useEffect(() => {
    if (path === undefined) return;
    visit.navigate(path);
    track({ name: "marketing_page_viewed" });
  }, [visit, path, track]);

  const ask = consent?.state === "unknown" || consent?.state === "expired";
  const eligible = path && path !== "/verify" && marketingPage(path);
  return (
    <InteractionContext.Provider value={track}>
      <PreferenceContext.Provider value={preference}>
        {children}
        {eligible && ask && <AnalyticsConsent preference={preference} banner />}
        {eligible && consent?.state === "unavailable" && (
          <output>Analytics is off. Check browser storage or open Cookies to try again.</output>
        )}
      </PreferenceContext.Provider>
    </InteractionContext.Provider>
  );
}

export function MarketingAnalytics({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [visit] = useState(() => createVisit(() => router.state.location));
  return visit ? <ActiveVisit visit={visit}>{children}</ActiveVisit> : children;
}
