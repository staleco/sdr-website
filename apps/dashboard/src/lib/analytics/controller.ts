import type { DashboardAnalyticsEvent, QuickConnectMethod } from "@staleco/sdr-api-client";
import { isDashboardAnalyticsEvent } from "@staleco/sdr-api-client/dashboard";
import { createConsentGate } from "./consent";

export type DispatchResult = "sent" | "skipped" | "cancelled" | "failed";

interface DashboardAnalyticsOptions {
  readonly enabled?: boolean;
  readonly send: (event: DashboardAnalyticsEvent, signal: AbortSignal) => void | Promise<void>;
}

const SEND_TIMEOUT_MS = 5_000;

async function dispatch(
  send: DashboardAnalyticsOptions["send"],
  event: DashboardAnalyticsEvent,
  grant: AbortSignal,
): Promise<DispatchResult> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timeout = setTimeout(cancel, SEND_TIMEOUT_MS);
  grant.addEventListener("abort", cancel, { once: true });
  const { signal } = controller;
  const cancelled = new Promise<void>((resolve) => {
    signal.addEventListener("abort", () => resolve(), { once: true });
  });

  try {
    await Promise.race([send(event, signal), cancelled]);
    return signal.aborted ? "cancelled" : "sent";
  } catch {
    return signal.aborted ? "cancelled" : "failed";
  } finally {
    clearTimeout(timeout);
    grant.removeEventListener("abort", cancel);
  }
}

export function createDashboardAnalytics(options: DashboardAnalyticsOptions) {
  const consent = createConsentGate();
  let viewedQuickConnect = false;
  const exposedExperiments = new Set<string>();

  function resetDedup() {
    viewedQuickConnect = false;
    exposedExperiments.clear();
  }

  async function sendEvent(event: DashboardAnalyticsEvent): Promise<DispatchResult> {
    const grant = consent.currentSignal();
    if (!grant || options.enabled !== true) return "skipped";
    if (!isDashboardAnalyticsEvent(event) || grant.aborted) return "skipped";
    return dispatch(options.send, event, grant);
  }

  return {
    setConsent(choice: Parameters<typeof consent.setConsent>[0]) {
      if (choice.state !== "granted") resetDedup();
      consent.setConsent(choice);
    },
    dispose() {
      resetDedup();
      consent.revoke();
    },
    trackQuickConnectViewed() {
      const grant = consent.currentSignal();
      if (!grant || options.enabled !== true || viewedQuickConnect) {
        return Promise.resolve<DispatchResult>("skipped");
      }
      viewedQuickConnect = true;
      return sendEvent({ name: "quick_connect_viewed", occurredAt: new Date().toISOString() });
    },
    trackQuickConnectSelected(method: QuickConnectMethod) {
      return sendEvent({
        name: "quick_connect_selected",
        method,
        occurredAt: new Date().toISOString(),
      });
    },
    trackExperimentExposed(experiment: string, variant: string) {
      const key = `${experiment}:${variant}`;
      const grant = consent.currentSignal();
      if (!grant || options.enabled !== true || exposedExperiments.has(key)) {
        return Promise.resolve<DispatchResult>("skipped");
      }
      const event: DashboardAnalyticsEvent = {
        name: "experiment_exposed",
        experiment,
        variant,
        occurredAt: new Date().toISOString(),
      };
      if (!isDashboardAnalyticsEvent(event)) {
        return Promise.resolve<DispatchResult>("skipped");
      }
      exposedExperiments.add(key);
      return sendEvent(event);
    },
  };
}
