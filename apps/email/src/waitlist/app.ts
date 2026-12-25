import { Hono } from "hono";
import type { Query } from "./registrations.ts";
import { parseSubmission, readSubmission } from "./submission.ts";
import type { VerifyToken } from "./turnstile.ts";
import { unsubscribe } from "./unsubscribe.ts";
import { confirmEmail, requestVerification } from "./verification.ts";

type SignupPause = "intake_disabled" | "dispatch_unavailable" | "turnstile_config";
export type Diagnostic =
  | SignupPause
  | "turnstile_invalid_secret"
  | "turnstile_unavailable"
  | "rate_limiter"
  | "database_binding"
  | "database_write"
  | "timeout"
  | "unexpected";

interface Dependencies {
  admits: (request: Request) => boolean;
  limit: (key: string) => Promise<{ success: boolean }>;
  verify: VerifyToken | SignupPause;
  query: Query;
  fail: (reason: Diagnostic) => Response;
}

export const SIGNUP = "/waitlist/signup";
const VERIFY = "/waitlist/verify";
const UNSUBSCRIBE = "/waitlist/unsubscribe";
export const unavailable = () => failure(503, "unavailable", "Could not confirm request");
const rejected = () => failure(403, "verification_failed", "Please retry verification");

const API_SECURITY_HEADERS = {
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
} as const;

function applySecurityHeaders(headers: Headers) {
  for (const [name, value] of Object.entries(API_SECURITY_HEADERS)) {
    headers.set(name, value);
  }
}

function failure(
  status: 400 | 403 | 404 | 405 | 413 | 415 | 429 | 503,
  code: string,
  message: string,
) {
  const headers = new Headers({ ...API_SECURITY_HEADERS, "Cache-Control": "no-store" });
  if (status === 405) headers.set("Allow", "POST");
  if (status === 429) headers.set("Retry-After", "60");
  return Response.json({ error: { code, message } }, { status, headers });
}

async function checkLimit(request: Request, deps: Dependencies) {
  const key = request.headers.get("CF-Connecting-IP") || "local";
  try {
    const limit = await deps.limit(key);
    if (limit.success !== true) return failure(429, "rate_limited", "Try again in a minute");
  } catch {
    return deps.fail("rate_limiter");
  }
}

async function submit(request: Request, deps: Dependencies, signal: AbortSignal) {
  if (!deps.admits(request)) return failure(403, "forbidden", "Request not permitted");
  const { pathname: path, search } = new URL(request.url);
  if (path === SIGNUP && typeof deps.verify !== "function") return deps.fail(deps.verify);
  const denied = await checkLimit(request, deps);
  if (denied) return denied;
  if (signal.aborted) return deps.fail("unexpected");
  if (search) return failure(400, "invalid_request", "Unexpected query");
  const type = request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json" || request.headers.has("Content-Encoding")) {
    return failure(415, "unsupported_type", "Expected uncompressed JSON");
  }

  const body = await readSubmission(request, signal);
  if (signal.aborted) return deps.fail("unexpected");
  if (body.status === 413) return failure(413, "too_large", "Request too large");
  if (body.status === 400) return failure(400, "invalid_request", "Expected JSON");
  if (path === UNSUBSCRIBE) {
    const accepted = await unsubscribe(deps.query, body.value, signal);
    if (!accepted) return failure(400, "invalid_request", "Invalid link");
    return new Response(null, {
      status: 204,
      headers: { ...API_SECURITY_HEADERS, "Cache-Control": "no-store" },
    });
  }
  if (path === VERIFY) {
    const status = await confirmEmail(deps.query, body.value, signal);
    if (!status) return failure(400, "invalid_request", "Invalid link");
    return success({ status });
  }
  if (path !== SIGNUP) return deps.fail("unexpected");
  return signup(deps, body.value, signal);
}

function success(data: { accepted: true } | { status: string }) {
  return Response.json(
    { data },
    { headers: { ...API_SECURITY_HEADERS, "Cache-Control": "no-store" } },
  );
}

async function signup(deps: Dependencies, value: unknown, signal: AbortSignal) {
  if (typeof deps.verify !== "function") return deps.fail(deps.verify);
  const result = parseSubmission(value);
  if (result.status === 400) return failure(400, "invalid_email", "Enter a valid email address");
  if (result.status === 403) return rejected();
  const verdict = await deps.verify(result.token, signal);
  if (signal.aborted) return deps.fail("unexpected");
  if (verdict === "invalid_secret") return deps.fail("turnstile_invalid_secret");
  if (verdict === "unavailable") return deps.fail("turnstile_unavailable");
  if (verdict !== "verified") return rejected();
  try {
    await requestVerification(deps.query, result.email);
  } catch {
    return deps.fail("database_write");
  }
  return success({ accepted: true });
}

async function handleRequest(request: Request, deps: Dependencies) {
  const controller = new AbortController();
  const expired = new Promise<Response>((resolve) => {
    controller.signal.addEventListener(
      "abort",
      () => resolve(deps.fail(request.signal.aborted ? "unexpected" : "timeout")),
      { once: true },
    );
  });
  const cancel = () => controller.abort();
  const timeout = setTimeout(cancel, 6000);
  request.signal.addEventListener("abort", cancel, { once: true });
  try {
    if (request.signal.aborted) return deps.fail("unexpected");
    return await Promise.race([submit(request, deps, controller.signal), expired]);
  } finally {
    clearTimeout(timeout);
    request.signal.removeEventListener("abort", cancel);
  }
}

export function createWaitlistApp(
  options: Omit<Dependencies, "fail">,
  fail: Dependencies["fail"] = unavailable,
) {
  const deps = { ...options, fail };
  const app = new Hono();
  app.use("*", async (c, next) => {
    await next();
    applySecurityHeaders(c.res.headers);
  });
  app.onError(() => {
    const response = fail("unexpected");
    applySecurityHeaders(response.headers);
    return response;
  });
  for (const path of [SIGNUP, VERIFY, UNSUBSCRIBE]) {
    app.post(path, (c) => handleRequest(c.req.raw, deps));
    app.all(path, () => failure(405, "method_not_allowed", "POST required"));
  }
  app.notFound(() => failure(404, "not_found", "Route not found"));
  return app;
}
