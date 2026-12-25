import type { DashboardAnalyticsEvent } from "@staleco/sdr-api-client";
import { isAccountMembership, isDashboardAnalyticsEvent } from "@staleco/sdr-api-client/dashboard";
import { handleAccountMe } from "./sdr-api";
import type { AnalyticsDeliveryConfig, ServiceFetcher } from "./types";

const MAX_ANALYTICS_BYTES = 1024;
const SEND_TIMEOUT_MS = 5000;
const NO_STORE = { "Cache-Control": "no-store" } as const;
const POSTHOG_ENDPOINTS = {
  eu: "https://eu.i.posthog.com/i/v0/e/",
  us: "https://us.i.posthog.com/i/v0/e/",
} as const;

function failure(status: 400 | 403 | 415 | 503, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status, headers: NO_STORE });
}

function noContent() {
  return new Response(null, { status: 204, headers: NO_STORE });
}

function createDeadline(requestSignal: AbortSignal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timeout = setTimeout(cancel, SEND_TIMEOUT_MS);
  if (requestSignal.aborted) cancel();
  else requestSignal.addEventListener("abort", cancel, { once: true });
  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timeout);
      requestSignal.removeEventListener("abort", cancel);
    },
  };
}

async function readBody(request: Request, signal: AbortSignal): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return;
  const cancel = () => void reader.cancel().catch(() => {});
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const bytes = new Uint8Array(MAX_ANALYTICS_BYTES);
    let offset = 0;
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > bytes.length) {
        cancel();
        return;
      }
      bytes.set(value, offset);
      offset += value.length;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, offset)));
  } catch {
    return;
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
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
  const response = await handleAccountMe(request, userId, sdrApi);
  if (!response.ok) return response;
  const payload = (await response.json().catch(() => null)) as {
    data?: { account?: unknown };
  } | null;
  const account = payload?.data?.account;
  if (!isAccountMembership(account) || account.status !== "active") {
    return failure(403, "forbidden", "Active account required");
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
    return failure(403, "forbidden", "Same origin required");
  }
  const type = request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json" || request.headers.has("Content-Encoding")) {
    return failure(415, "unsupported_type", "Expected uncompressed JSON");
  }
  if (url.search) {
    return failure(400, "invalid_request", "Unexpected query");
  }

  const readDeadline = createDeadline(request.signal);
  let input: unknown;
  try {
    if (readDeadline.signal.aborted) return failure(503, "unavailable", "Request aborted");
    input = await readBody(request, readDeadline.signal);
    if (readDeadline.signal.aborted) return failure(503, "unavailable", "Request aborted");
  } finally {
    readDeadline.cleanup();
  }
  if (!isDashboardAnalyticsEvent(input)) {
    return failure(400, "invalid_request", "Invalid analytics event");
  }

  const denied = await requireActiveAccount(request, userId, sdrApi);
  if (denied) return denied;

  const delivery = validDeliveryConfig(config);
  if (!delivery) return noContent();

  const sendDeadline = createDeadline(request.signal);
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
          event: input.name,
          distinct_id: distinctId,
          timestamp: input.occurredAt,
          properties: {
            $process_person_profile: false,
            $geoip_disable: true,
            $ip: null,
            schema_version: 1,
            source: "dashboard",
            ...eventProperties(input),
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
