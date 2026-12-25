import {
  isAccountMembership,
  isApiKeyInventoryResponse,
  isCreateApiKeyRequest,
  isCreateApiKeyResponse,
  isUsageTelemetryResponse,
  isUsageWindow,
  isValidKeyId,
} from "@staleco/sdr-api-client/dashboard";
import type { ServiceFetcher } from "./types";

const UPSTREAM_ORIGIN = "https://sdr-api.internal";
const UPSTREAM_TIMEOUT_MS = 6000;
const MAX_REQUEST_BYTES = 1024;
const NO_STORE = { "Cache-Control": "no-store" } as const;

function failure(
  status: 400 | 403 | 404 | 409 | 415 | 429 | 502 | 503,
  code: string,
  message: string,
) {
  return Response.json({ error: { code, message } }, { status, headers: NO_STORE });
}

const unavailable = () => failure(503, "unavailable", "Account backend unavailable");

async function readBody(request: Request, signal: AbortSignal): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return;
  const cancel = () => void reader.cancel().catch(() => {});
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const bytes = new Uint8Array(MAX_REQUEST_BYTES);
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

function mapUpstreamError(status: number) {
  if (status === 400) return failure(400, "invalid_request", "Invalid key request");
  if (status === 403) return failure(403, "forbidden", "Account access required");
  if (status === 404) return failure(404, "not_found", "API key not found");
  if (status === 409) return failure(409, "conflict", "Key limit or state conflict");
  if (status === 429) return failure(429, "rate_limited", "Too many requests");
  if (status === 503) return unavailable();
  return failure(502, "bad_gateway", "Upstream service error");
}

function unwrapData(payload: unknown): unknown {
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || !("data" in payload)) {
    return undefined;
  }
  return (payload as { data: unknown }).data;
}

function createDeadline(requestSignal: AbortSignal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timeout = setTimeout(cancel, UPSTREAM_TIMEOUT_MS);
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

async function callUpstream(
  sdrApi: ServiceFetcher,
  request: Request,
  userId: string,
  target: {
    method: "GET" | "POST" | "DELETE";
    path: string;
    body?: string;
    validate?: (data: unknown) => boolean;
  },
) {
  const deadline = createDeadline(request.signal);
  if (deadline.signal.aborted) {
    deadline.cleanup();
    return unavailable();
  }
  const headers = new Headers({ Accept: "application/json", "X-SDR-User-Id": userId });
  if (target.body !== undefined) headers.set("Content-Type", "application/json");
  const expired = new Promise<Response>((resolve) =>
    deadline.signal.addEventListener("abort", () => resolve(unavailable()), { once: true }),
  );
  const run = async (): Promise<Response> => {
    const upstream = await sdrApi.fetch(`${UPSTREAM_ORIGIN}${target.path}`, {
      method: target.method,
      headers,
      body: target.body,
      signal: deadline.signal,
    });
    if (!upstream.ok) return mapUpstreamError(upstream.status);
    if (target.method === "DELETE" && upstream.status === 204) {
      return Response.json({ data: { ok: true } }, { status: 200, headers: NO_STORE });
    }
    const payload = await upstream.json().catch(() => null);
    const data = unwrapData(payload);
    if (target.method === "DELETE") {
      if (data && typeof data === "object" && (data as { ok?: unknown }).ok === true) {
        return Response.json({ data: { ok: true } }, { status: 200, headers: NO_STORE });
      }
      return failure(502, "invalid_response", "Invalid backend response");
    }
    if (target.validate && !target.validate(data)) {
      return failure(502, "invalid_response", "Invalid backend response");
    }
    return Response.json(
      { data },
      { status: target.method === "POST" ? 201 : 200, headers: NO_STORE },
    );
  };
  try {
    return await Promise.race([run(), expired]);
  } catch {
    return unavailable();
  } finally {
    deadline.cleanup();
  }
}

export async function handleAccountMe(request: Request, userId: string, sdrApi?: ServiceFetcher) {
  if (!sdrApi) {
    return Response.json({ data: { userId } }, { status: 200, headers: NO_STORE });
  }
  const response = await callUpstream(sdrApi, request, userId, {
    method: "GET",
    path: "/internal/accounts/me",
    validate: isAccountMembership,
  });
  if (response.status === 404) {
    return failure(403, "forbidden", "Account enrollment required");
  }
  if (!response.ok) return response;
  const payload = await response.json().catch(() => null);
  const account = unwrapData(payload);
  if (!isAccountMembership(account)) {
    return failure(502, "invalid_response", "Invalid backend response");
  }
  return Response.json({ data: { userId, account } }, { status: 200, headers: NO_STORE });
}

export async function handleListKeys(request: Request, userId: string, sdrApi?: ServiceFetcher) {
  if (new URL(request.url).search) return failure(400, "invalid_request", "Unexpected query");
  if (!sdrApi) return unavailable();
  return callUpstream(sdrApi, request, userId, {
    method: "GET",
    path: "/internal/keys",
    validate: isApiKeyInventoryResponse,
  });
}

export async function handleCreateKey(request: Request, userId: string, sdrApi?: ServiceFetcher) {
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) {
    return failure(403, "forbidden", "Same origin required");
  }
  const type = request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json" || request.headers.has("Content-Encoding")) {
    return failure(415, "unsupported_type", "Expected uncompressed JSON");
  }
  if (url.search) return failure(400, "invalid_request", "Unexpected query");
  if (!sdrApi) return unavailable();

  const deadline = createDeadline(request.signal);
  let input: unknown;
  try {
    if (deadline.signal.aborted) return unavailable();
    input = await readBody(request, deadline.signal);
    if (deadline.signal.aborted) return unavailable();
  } finally {
    deadline.cleanup();
  }
  if (!isCreateApiKeyRequest(input)) {
    return failure(400, "invalid_request", "Invalid key configuration");
  }

  return callUpstream(sdrApi, request, userId, {
    method: "POST",
    path: "/internal/keys",
    body: JSON.stringify({ ...input, name: input.name.trim() }),
    validate: isCreateApiKeyResponse,
  });
}

export async function handleRevokeKey(
  request: Request,
  id: string,
  userId: string,
  sdrApi?: ServiceFetcher,
) {
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) {
    return failure(403, "forbidden", "Same origin required");
  }
  if (url.search || !isValidKeyId(id)) {
    return failure(400, "invalid_request", "Invalid key identifier");
  }
  if (!sdrApi) return unavailable();
  return callUpstream(sdrApi, request, userId, {
    method: "DELETE",
    path: `/internal/keys/${encodeURIComponent(id)}`,
  });
}

export async function handleUsage(request: Request, userId: string, sdrApi?: ServiceFetcher) {
  const params = new URL(request.url).searchParams;
  const keys = [...params.keys()];
  if (keys.length > 1 || (keys.length === 1 && keys[0] !== "window")) {
    return failure(400, "invalid_request", "Unexpected query");
  }
  const windowParam = params.get("window") ?? "30d";
  if (!isUsageWindow(windowParam)) {
    return failure(400, "invalid_request", "Invalid usage window");
  }
  if (!sdrApi) return unavailable();
  return callUpstream(sdrApi, request, userId, {
    method: "GET",
    path: `/internal/usage?window=${encodeURIComponent(windowParam)}`,
    validate: isUsageTelemetryResponse,
  });
}
