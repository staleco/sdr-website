import { discoveryProperties } from "./discovery";
import type { MarketingEvent } from "./events";

const endpoints = {
  eu: "https://eu.i.posthog.com/i/v0/e/",
  us: "https://us.i.posthog.com/i/v0/e/",
};

function eventProperties(event: MarketingEvent, search: string) {
  switch (event.name) {
    case "marketing_page_viewed":
      return discoveryProperties(search, document.referrer, navigator.userAgent);
    case "marketing_navigation_clicked":
      return { target: event.target };
    case "waitlist_cta_clicked":
      return { placement: event.placement };
    case "waitlist_registration_failed":
      return { reason: event.reason };
    default:
      return {};
  }
}

// Direct capture avoids SDK startup, cookies, automatic events and background requests.
export function postHogSender(currentSearch: () => string) {
  const token: unknown = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
  const region: unknown = import.meta.env.VITE_POSTHOG_REGION;
  if (import.meta.env.VITE_WAITLIST_ANALYTICS !== "true") return;
  if (typeof token !== "string" || !/^phc_[a-zA-Z0-9]{16,128}$/.test(token)) return;
  if (region !== "eu" && region !== "us") return;

  return async (event: MarketingEvent, signal: AbortSignal) => {
    if (signal.aborted) return;
    const response = await fetch(endpoints[region], {
      method: "POST",
      signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: token,
        event: event.name,
        distinct_id: event.session_id,
        timestamp: event.occurred_at,
        properties: {
          $process_person_profile: false,
          $geoip_disable: true,
          $ip: null,
          schema_version: event.schema_version,
          source: event.source,
          page: event.page,
          ...eventProperties(event, currentSearch()),
        },
      }),
    });
    if (!response.ok) throw new Error("Analytics delivery failed");
  };
}
