import { Hono } from "hono";
import type { Query } from "./registrations.ts";
import { parseSubmission, readSubmission } from "./submission.ts";
import type { VerifyToken } from "./turnstile.ts";
import { unsubscribe } from "./unsubscribe.ts";
import { confirmEmail, requestVerification } from "./verification.ts";

interface Dependencies {
  limit: (key: string) => Promise<{ success: boolean }>;
  verify: VerifyToken;
  query: Query;
}

const SIGNUP = "/waitlist/signup";
const VERIFY = "/waitlist/verify";
const UNSUBSCRIBE = "/waitlist/unsubscribe";
const unavailable = () => failure(503, "unavailable", "Could not confirm request");
const rejected = () => failure(403, "verification_failed", "Please retry verification");

function failure(
  status: 400 | 403 | 404 | 405 | 413 | 415 | 429 | 503,
  code: string,
  message: string,
) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (status === 405) headers.set("Allow", "POST");
  if (status === 429) headers.set("Retry-After", "60");
  return Response.json({ error: { code, message } }, { status, headers });
}

// Public admission requires a separately reviewed production origin policy.
function localAdmission(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  return (
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
    (url.pathname !== VERIFY || origin === url.origin) &&
    (origin === "http://localhost:5173" || origin === "http://127.0.0.1:5173")
  );
}

async function submit(request: Request, deps: Dependencies, signal: AbortSignal) {
  if (!localAdmission(request)) return failure(403, "forbidden", "Request not permitted");
  const key = request.headers.get("CF-Connecting-IP") || "local";
  const limit = await deps.limit(key);
  if (limit.success !== true) return failure(429, "rate_limited", "Try again in a minute");
  if (signal.aborted) return unavailable();
  if (new URL(request.url).search) return failure(400, "invalid_request", "Unexpected query");
  const type = request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json" || request.headers.has("Content-Encoding")) {
    return failure(415, "unsupported_type", "Expected uncompressed JSON");
  }

  const body = await readSubmission(request, signal);
  if (signal.aborted) return unavailable();
  if (body.status === 413) return failure(413, "too_large", "Request too large");
  if (body.status === 400) return failure(400, "invalid_request", "Expected JSON");
  const path = new URL(request.url).pathname;
  if (path === UNSUBSCRIBE) {
    const accepted = await unsubscribe(deps.query, body.value, signal);
    if (!accepted) return failure(400, "invalid_request", "Invalid link");
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  }
  if (path === VERIFY) {
    const status = await confirmEmail(deps.query, body.value, signal);
    if (!status) return failure(400, "invalid_request", "Invalid link");
    return success({ status });
  }
  return signup(deps, body.value, signal);
}

function success(data: { accepted: true } | { status: string }) {
  return Response.json({ data }, { headers: { "Cache-Control": "no-store" } });
}

async function signup(deps: Dependencies, value: unknown, signal: AbortSignal) {
  const result = parseSubmission(value);
  if (result.status === 400) return failure(400, "invalid_email", "Enter a valid email address");
  if (result.status === 403) return rejected();
  const verdict = await deps.verify(result.token, signal);
  if (signal.aborted || verdict === "unavailable") return unavailable();
  if (verdict !== "verified") return rejected();
  await requestVerification(deps.query, result.email);
  return success({ accepted: true });
}

async function handleRequest(request: Request, deps: Dependencies) {
  const controller = new AbortController();
  const expired = new Promise<Response>((resolve) => {
    controller.signal.addEventListener("abort", () => resolve(unavailable()), { once: true });
  });
  const cancel = () => controller.abort();
  const timeout = setTimeout(cancel, 6000);
  request.signal.addEventListener("abort", cancel, { once: true });
  try {
    if (request.signal.aborted) return unavailable();
    return await Promise.race([submit(request, deps, controller.signal), expired]);
  } finally {
    clearTimeout(timeout);
    request.signal.removeEventListener("abort", cancel);
  }
}

export function createWaitlistApp(deps: Dependencies) {
  const app = new Hono();
  app.onError(unavailable);
  for (const path of [SIGNUP, VERIFY, UNSUBSCRIBE]) {
    app.post(path, (c) => handleRequest(c.req.raw, deps));
    app.all(path, () => failure(405, "method_not_allowed", "POST required"));
  }
  app.notFound(() => failure(404, "not_found", "Route not found"));
  return app;
}
