import type { DashboardAnalyticsEvent } from "@staleco/sdr-api-client";
import { isDashboardAnalyticsEvent } from "@staleco/sdr-api-client/dashboard";
import { NO_STORE, createDeadline, jsonError, readJsonBody } from "./http";
import { fetchAccountMembership } from "./sdr-api";
import type { AnalyticsDeliveryConfig, ServiceFetcher } from "./types";

const MAX_ANALYTICS_BYTES = 1024;
const SEND_TIMEOUT_MS = 5000;
const POSTHOG_ENDPOINTS = {
  eu: "https://eu.i.posthog.com/i/v0/e/",
  us: "https://us.i.posthog.com/i/v0/e/",
} as const;

function noContent() {
  return new Response(null, { status: 204, headers: NO_STORE });
}

export async function deriveOpaqueAnalyticsId(userId: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`dashboard:${userId}`));
  const hex = Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return `sdr_dash_${hex}`;
}

function eventProperties(event: DashboardAnalyticsEvent) {
  if (event.name === "quick_connect_selected") {
    return { method: event.method };
  }
  if (event.name === "experiment_exposed") {
    return { experiment: event.experiment, variant: event.variant };
  }
  return {};
}

function validDeliveryConfig(config?: AnalyticsDeliveryConfig) {
  if (!config?.enabled) return null;
  if (config.region !== "eu" && config.region !== "us") return null;
  if (!config.projectToken || !/^phc_[a-zA-Z0-9]{16,128}$/.test(config.projectToken)) return null;
  if (!config.idSecret || config.idSecret.trim().length < 16) return null;
  return {
    endpoint: POSTHOG_ENDPOINTS[config.region],
    projectToken: config.projectToken,
    idSecret: config.idSecret,
    fetchImpl: config.fetchImpl ?? globalThis.fetch,
  };
}

async function requireActiveAccount(request: Request, userId: string, sdrApi?: ServiceFetcher) {
  if (!sdrApi) return null;
  const result = await fetchAccountMembership(request, userId, sdrApi);
  if (!result.ok) return result.response;
  if (result.data.status !== "active") {
    return jsonError(403, "forbidden", "Active account required");
  }
  return null;
}

export async function handleAnalyticsEvent(
  request: Request,
  userId: string,
  sdrApi?: ServiceFetcher,
  config?: AnalyticsDeliveryConfig,
): Promise<Response> {
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) {
    return jsonError(403, "forbidden", "Same origin required");
  }
  const type = request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json" || request.headers.has("Content-Encoding")) {
    return jsonError(415, "unsupported_type", "Expected uncompressed JSON");
  }
  if (url.search) {
    return jsonError(400, "invalid_request", "Unexpected query");
  }

  const readDeadline = createDeadline(request.signal, SEND_TIMEOUT_MS);
  let body: Awaited<ReturnType<typeof readJsonBody>>;
  try {
    if (readDeadline.signal.aborted) return jsonError(503, "unavailable", "Request aborted");
    body = await readJsonBody(request, MAX_ANALYTICS_BYTES, readDeadline.signal);
    if (readDeadline.signal.aborted) return jsonError(503, "unavailable", "Request aborted");
  } finally {
    readDeadline.cleanup();
  }
  if (body.status === 413) return jsonError(413, "too_large", "Request too large");
  if (body.status === 400 || !isDashboardAnalyticsEvent(body.value)) {
    return jsonError(400, "invalid_request", "Invalid analytics event");
  }

  const denied = await requireActiveAccount(request, userId, sdrApi);
  if (denied) return denied;

  const delivery = validDeliveryConfig(config);
  if (!delivery) return noContent();

  const sendDeadline = createDeadline(request.signal, SEND_TIMEOUT_MS);
  try {
    const distinctId = await deriveOpaqueAnalyticsId(userId, delivery.idSecret);
    if (sendDeadline.signal.aborted) return noContent();
    const expired = new Promise<void>((resolve) =>
      sendDeadline.signal.addEventListener("abort", () => resolve(), { once: true }),
    );
    const send = delivery
      .fetchImpl(delivery.endpoint, {
        method: "POST",
        signal: sendDeadline.signal,
        redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: delivery.projectToken,
          event: body.value.name,
          distinct_id: distinctId,
          timestamp: body.value.occurredAt,
          properties: {
            $process_person_profile: false,
            $geoip_disable: true,
            $ip: null,
            schema_version: 1,
            source: "dashboard",
            ...eventProperties(body.value),
          },
        }),
      })
      .then(() => undefined);
    await Promise.race([send, expired]);
  } catch {
    // Optional analytics must never fail dashboard flows or retry automatically.
  } finally {
    sendDeadline.cleanup();
  }
  return noContent();
}
