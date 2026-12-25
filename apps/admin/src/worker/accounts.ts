import {
  type AdminAccountPage,
  type AdminAccountSearch,
  type AdminAccountStatusChange,
  type AdminAccountSummary,
  isAdminAccountPage,
  isAdminAccountSearch,
  isAdminAccountStatusChange,
  isAdminAccountSummary,
} from "@staleco/sdr-api-client/accounts";
import { NO_STORE, createDeadline, jsonError, readJsonBody } from "./http";
import type { ServiceFetcher } from "./types";

const UPSTREAM_ORIGIN = "https://sdr-api.internal";
const UPSTREAM_TIMEOUT_MS = 6000;
const MAX_REQUEST_BYTES = 1024;

const unavailable = () => jsonError(503, "unavailable", "Accounts service unavailable");

function mapUpstreamError(status: number) {
  if (status === 400) return jsonError(400, "invalid_request", "Invalid account request");
  if (status === 403) return jsonError(403, "forbidden", "Admin access required");
  if (status === 404) return jsonError(404, "not_found", "Account not found");
  if (status === 409) return jsonError(409, "conflict", "Account status conflict");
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

function checkPostPreconditions(request: Request): Response | null {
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
  return null;
}

async function forwardAdminPost<TInput, TOutput>(options: {
  request: Request;
  actor: string;
  sdrApi?: ServiceFetcher;
  path: string;
  validateInput: (value: unknown) => value is TInput;
  validateOutput: (value: unknown, input: TInput) => value is TOutput;
}): Promise<Response> {
  const preconditionError = checkPostPreconditions(options.request);
  if (preconditionError) return preconditionError;
  if (!options.sdrApi) return unavailable();

  const deadline = createDeadline(options.request.signal, UPSTREAM_TIMEOUT_MS);
  try {
    if (deadline.signal.aborted) return unavailable();
    const body = await readJsonBody(options.request, MAX_REQUEST_BYTES, deadline.signal);
    if (deadline.signal.aborted) return unavailable();
    if (body.status === 413) return jsonError(413, "too_large", "Request too large");
    if (body.status === 400 || !options.validateInput(body.value)) {
      return jsonError(400, "invalid_request", "Invalid account request");
    }

    const input = body.value;
    const expired = new Promise<Response>((resolve) =>
      deadline.signal.addEventListener("abort", () => resolve(unavailable()), { once: true }),
    );
    const run = async (): Promise<Response> => {
      const upstream = await options.sdrApi?.fetch(`${UPSTREAM_ORIGIN}${options.path}`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-SDR-Admin-Id": options.actor,
        },
        body: JSON.stringify(input),
        signal: deadline.signal,
      });
      if (!upstream) return unavailable();
      if (!upstream.ok) return mapUpstreamError(upstream.status);
      const payload = await upstream.json().catch(() => null);
      const data = unwrapData(payload);
      if (!options.validateOutput(data, input)) {
        return jsonError(502, "invalid_response", "Invalid backend response");
      }
      return Response.json({ data }, { status: 200, headers: NO_STORE });
    };

    return await Promise.race([run(), expired]);
  } catch {
    return unavailable();
  } finally {
    deadline.cleanup();
  }
}

export function handleSearchAccounts(request: Request, actor: string, sdrApi?: ServiceFetcher) {
  return forwardAdminPost<AdminAccountSearch, AdminAccountPage>({
    request,
    actor,
    sdrApi,
    path: "/internal/admin/accounts/search",
    validateInput: isAdminAccountSearch,
    validateOutput: (data): data is AdminAccountPage => isAdminAccountPage(data),
  });
}

export function handleUpdateAccountStatus(
  request: Request,
  actor: string,
  sdrApi?: ServiceFetcher,
) {
  return forwardAdminPost<AdminAccountStatusChange, AdminAccountSummary>({
    request,
    actor,
    sdrApi,
    path: "/internal/admin/accounts/status",
    validateInput: isAdminAccountStatusChange,
    validateOutput: (data, input): data is AdminAccountSummary =>
      isAdminAccountSummary(data) && data.userId === input.userId && data.status === input.status,
  });
}
