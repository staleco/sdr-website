import type { AccountMembership } from "@staleco/sdr-api-client";
import {
  isAccountMembership,
  isApiKeyInventoryResponse,
  isCreateApiKeyRequest,
  isCreateApiKeyResponse,
  isUsageTelemetryResponse,
  isUsageWindow,
  isValidKeyId,
} from "@staleco/sdr-api-client/dashboard";
import { NO_STORE, createDeadline, jsonError, readJsonBody } from "./http";
import type { ServiceFetcher } from "./types";

const UPSTREAM_ORIGIN = "https://sdr-api.internal";
const UPSTREAM_TIMEOUT_MS = 6000;
const MAX_REQUEST_BYTES = 1024;

const unavailable = () => jsonError(503, "unavailable", "Account backend unavailable");

function mapUpstreamError(status: number) {
  if (status === 400) return jsonError(400, "invalid_request", "Invalid request");
  if (status === 403) return jsonError(403, "forbidden", "Account access required");
  if (status === 404) return jsonError(404, "not_found", "Resource not found");
  if (status === 409) return jsonError(409, "conflict", "Request conflict");
  if (status === 429) return jsonError(429, "rate_limited", "Too many requests");
  if (status === 503) return unavailable();
  return jsonError(502, "bad_gateway", "Upstream service error");
}

function unwrapData(payload: unknown): unknown {
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || !("data" in payload)) {
    return undefined;
  }
  return (payload as { data: unknown }).data;
}

type UpstreamResult<T> = { ok: true; data: T } | { ok: false; response: Response };

async function fetchUpstream<T>(
  sdrApi: ServiceFetcher,
  request: Request,
  userId: string,
  target: {
    method: "GET" | "POST" | "DELETE";
    path: string;
    body?: string;
    validate: (data: unknown) => data is T;
    mapStatus?: (status: number) => Response | undefined;
  },
): Promise<UpstreamResult<T>> {
  const deadline = createDeadline(request.signal, UPSTREAM_TIMEOUT_MS);
  if (deadline.signal.aborted) {
    deadline.cleanup();
    return { ok: false, response: unavailable() };
  }
  const headers = new Headers({ Accept: "application/json", "X-SDR-User-Id": userId });
  if (target.body !== undefined) headers.set("Content-Type", "application/json");
  const expired = new Promise<UpstreamResult<T>>((resolve) =>
    deadline.signal.addEventListener(
      "abort",
      () => resolve({ ok: false, response: unavailable() }),
      {
        once: true,
      },
    ),
  );
  const run = async (): Promise<UpstreamResult<T>> => {
    const upstream = await sdrApi.fetch(`${UPSTREAM_ORIGIN}${target.path}`, {
      method: target.method,
      headers,
      body: target.body,
      signal: deadline.signal,
    });
    if (!upstream.ok) {
      return {
        ok: false,
        response: target.mapStatus?.(upstream.status) ?? mapUpstreamError(upstream.status),
      };
    }
    if (target.method === "DELETE" && upstream.status === 204) {
      const ok = { ok: true };
      return target.validate(ok)
        ? { ok: true, data: ok }
        : { ok: false, response: jsonError(502, "invalid_response", "Invalid backend response") };
    }
    const payload = await upstream.json().catch(() => null);
    const data = unwrapData(payload);
    if (!target.validate(data)) {
      return {
        ok: false,
        response: jsonError(502, "invalid_response", "Invalid backend response"),
      };
    }
    return { ok: true, data };
  };
  try {
    return await Promise.race([run(), expired]);
  } catch {
    return { ok: false, response: unavailable() };
  } finally {
    deadline.cleanup();
  }
}

function isOkResponse(value: unknown): value is { ok: true } {
  return !!value && typeof value === "object" && (value as { ok?: unknown }).ok === true;
}

export function fetchAccountMembership(
  request: Request,
  userId: string,
  sdrApi: ServiceFetcher,
): Promise<UpstreamResult<AccountMembership>> {
  return fetchUpstream(sdrApi, request, userId, {
    method: "GET",
    path: "/internal/accounts/me",
    validate: isAccountMembership,
    mapStatus: (status) =>
      status === 404 ? jsonError(403, "forbidden", "Account enrollment required") : undefined,
  });
}

export async function handleAccountMe(request: Request, userId: string, sdrApi?: ServiceFetcher) {
  if (!sdrApi) {
    return Response.json({ data: { userId } }, { status: 200, headers: NO_STORE });
  }
  const result = await fetchAccountMembership(request, userId, sdrApi);
  if (!result.ok) return result.response;
  return Response.json(
    { data: { userId, account: result.data } },
    { status: 200, headers: NO_STORE },
  );
}

export async function handleListKeys(request: Request, userId: string, sdrApi?: ServiceFetcher) {
  if (new URL(request.url).search) return jsonError(400, "invalid_request", "Unexpected query");
  if (!sdrApi) return unavailable();
  const result = await fetchUpstream(sdrApi, request, userId, {
    method: "GET",
    path: "/internal/keys",
    validate: isApiKeyInventoryResponse,
  });
  return result.ok
    ? Response.json({ data: result.data }, { status: 200, headers: NO_STORE })
    : result.response;
}

export async function handleCreateKey(request: Request, userId: string, sdrApi?: ServiceFetcher) {
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) {
    return jsonError(403, "forbidden", "Same origin required");
  }
  const type = request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json" || request.headers.has("Content-Encoding")) {
    return jsonError(415, "unsupported_type", "Expected uncompressed JSON");
  }
  if (url.search) return jsonError(400, "invalid_request", "Unexpected query");
  if (!sdrApi) return unavailable();

  const deadline = createDeadline(request.signal, UPSTREAM_TIMEOUT_MS);
  let body: Awaited<ReturnType<typeof readJsonBody>>;
  try {
    if (deadline.signal.aborted) return unavailable();
    body = await readJsonBody(request, MAX_REQUEST_BYTES, deadline.signal);
    if (deadline.signal.aborted) return unavailable();
  } finally {
    deadline.cleanup();
  }
  if (body.status === 413) return jsonError(413, "too_large", "Request too large");
  if (body.status === 400 || !isCreateApiKeyRequest(body.value)) {
    return jsonError(400, "invalid_request", "Invalid key configuration");
  }

  const result = await fetchUpstream(sdrApi, request, userId, {
    method: "POST",
    path: "/internal/keys",
    body: JSON.stringify({ ...body.value, name: body.value.name.trim() }),
    validate: isCreateApiKeyResponse,
  });
  return result.ok
    ? Response.json({ data: result.data }, { status: 201, headers: NO_STORE })
    : result.response;
}

export async function handleRevokeKey(
  request: Request,
  id: string,
  userId: string,
  sdrApi?: ServiceFetcher,
) {
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) {
    return jsonError(403, "forbidden", "Same origin required");
  }
  if (url.search || !isValidKeyId(id)) {
    return jsonError(400, "invalid_request", "Invalid key identifier");
  }
  if (!sdrApi) return unavailable();
  const result = await fetchUpstream(sdrApi, request, userId, {
    method: "DELETE",
    path: `/internal/keys/${encodeURIComponent(id)}`,
    validate: isOkResponse,
  });
  return result.ok
    ? Response.json({ data: { ok: true } }, { status: 200, headers: NO_STORE })
    : result.response;
}

export async function handleUsage(request: Request, userId: string, sdrApi?: ServiceFetcher) {
  const params = new URL(request.url).searchParams;
  const keys = [...params.keys()];
  if (keys.length > 1 || (keys.length === 1 && keys[0] !== "window")) {
    return jsonError(400, "invalid_request", "Unexpected query");
  }
  const windowParam = params.get("window") ?? "30d";
  if (!isUsageWindow(windowParam)) {
    return jsonError(400, "invalid_request", "Invalid usage window");
  }
  if (!sdrApi) return unavailable();
  const result = await fetchUpstream(sdrApi, request, userId, {
    method: "GET",
    path: `/internal/usage?window=${encodeURIComponent(windowParam)}`,
    validate: isUsageTelemetryResponse,
  });
  return result.ok
    ? Response.json({ data: result.data }, { status: 200, headers: NO_STORE })
    : result.response;
}
