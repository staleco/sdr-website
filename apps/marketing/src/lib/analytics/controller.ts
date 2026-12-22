import { createConsentGate } from "./consent";
import { type MarketingAction, type MarketingEvent, readMarketingAction } from "./events";

interface MarketingAnalyticsOptions {
  readonly publicLaunch?: boolean;
  /** A local sequence number per completed navigation, never a URL or user ID. */
  readonly currentNavigation: () => { id: number; pathname: string };
  readonly send: (event: MarketingEvent, signal: AbortSignal) => void | Promise<void>;
}

type DispatchResult = "sent" | "skipped" | "cancelled" | "failed";
const SEND_TIMEOUT_MS = 5_000;

async function dispatch(
  send: MarketingAnalyticsOptions["send"],
  event: MarketingEvent,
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

export function createMarketingAnalytics(options: MarketingAnalyticsOptions) {
  const consent = createConsentGate();
  let session: { id: string; lastView?: number } | undefined;

  function getSession(signal: AbortSignal) {
    if (!session) {
      session = { id: crypto.randomUUID() };
      signal.addEventListener(
        "abort",
        () => {
          session = undefined;
        },
        { once: true },
      );
    }
    return session;
  }

  async function track(input: MarketingAction): Promise<DispatchResult> {
    const grant = consent.currentSignal();
    if (!grant || options.publicLaunch !== true) return "skipped";

    try {
      const { pathname, id } = options.currentNavigation();
      const action = readMarketingAction(input, pathname);
      if (!action || !Number.isSafeInteger(id) || grant.aborted) return "skipped";

      const visit = getSession(grant);
      if (action.name === "marketing_page_viewed") {
        if (visit.lastView === id) return "skipped";
        visit.lastView = id;
      }

      const event: MarketingEvent = {
        ...action,
        schema_version: 1,
        source: "marketing",
        session_id: visit.id,
        occurred_at: new Date().toISOString(),
      };
      return dispatch(options.send, event, grant);
    } catch {
      // Never log payloads or retry a failed optional event.
      return grant.aborted ? "cancelled" : "failed";
    }
  }

  return { track, setConsent: consent.setConsent, dispose: consent.revoke };
}
