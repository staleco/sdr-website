import type { QuickConnectMethod } from "@staleco/sdr-api-client";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { AnalyticsConsent } from "../lib/analytics/consent";
import { createDashboardAnalytics } from "../lib/analytics/controller";
import {
  DASHBOARD_ANALYTICS_PREFERENCE_KEY,
  createDashboardAnalyticsPreferences,
} from "../lib/analytics/preferences";
import { apiClient } from "../lib/api";

export interface DashboardAnalyticsContextValue {
  readonly enabled: boolean;
  readonly consent: AnalyticsConsent;
  readonly grant: () => void;
  readonly refuse: () => void;
  readonly withdraw: () => void;
  readonly trackQuickConnectViewed: () => void;
  readonly trackQuickConnectSelected: (method: QuickConnectMethod) => void;
  readonly trackExperimentExposed: (experiment: string, variant: string) => void;
}

const noop = () => {};

const disabledContext: DashboardAnalyticsContextValue = {
  enabled: false,
  consent: { state: "unknown" },
  grant: noop,
  refuse: noop,
  withdraw: noop,
  trackQuickConnectViewed: noop,
  trackQuickConnectSelected: noop,
  trackExperimentExposed: noop,
};

const AnalyticsContext = createContext<DashboardAnalyticsContextValue>(disabledContext);

export function useDashboardAnalytics() {
  return useContext(AnalyticsContext);
}

export function DashboardAnalyticsProvider({ children }: { children: ReactNode }) {
  const [enabled] = useState(() => import.meta.env.VITE_DASHBOARD_ANALYTICS === "true");
  const [store] = useState(() => createDashboardAnalyticsPreferences());
  const [controller] = useState(() =>
    createDashboardAnalytics({
      enabled,
      send: (event, signal) => apiClient.sendAnalyticsEvent(event, signal),
    }),
  );
  const [consent, setConsentState] = useState<AnalyticsConsent>({ state: "unknown" });

  const apply = useCallback(
    (next: AnalyticsConsent) => {
      controller.setConsent(next);
      setConsentState(next);
    },
    [controller],
  );

  useEffect(() => {
    if (!enabled) return;
    const refresh = () => apply(store.read());
    const onStorage = (event: StorageEvent) => {
      if (event.key === DASHBOARD_ANALYTICS_PREFERENCE_KEY || event.key === null) refresh();
    };
    const onPageHide = () => controller.dispose();
    refresh();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("pagehide", onPageHide);
      controller.dispose();
    };
  }, [enabled, store, controller, apply]);

  const value = useMemo<DashboardAnalyticsContextValue>(() => {
    if (!enabled) return disabledContext;
    return {
      enabled: true,
      consent,
      grant: () => apply(store.grant()),
      refuse: () => apply(store.refuse()),
      withdraw: () => apply(store.withdraw()),
      trackQuickConnectViewed: () => void controller.trackQuickConnectViewed(),
      trackQuickConnectSelected: (method) => void controller.trackQuickConnectSelected(method),
      trackExperimentExposed: (experiment, variant) =>
        void controller.trackExperimentExposed(experiment, variant),
    };
  }, [enabled, consent, apply, store, controller]);

  return <AnalyticsContext.Provider value={value}>{children}</AnalyticsContext.Provider>;
}
