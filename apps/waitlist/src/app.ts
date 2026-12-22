import { Hono } from "hono";
import { readSubmission } from "./submission.ts";
import type { VerifyToken } from "./turnstile.ts";

interface Dependencies {
  limit: (key: string) => Promise<{ success: boolean }>;
  verify: VerifyToken;
  insert: (sql: string, email: string) => Promise<{ success: boolean }>;
}

// A conflict confirms membership without changing an invitation or the original signup time.
const REGISTER = "INSERT INTO waitlist (email) VALUES (?) ON CONFLICT(email) DO NOTHING";
const PATH = "/waitlist/signup";
const unavailable = () => failure(503, "unavailable", "Could not confirm registration");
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
    (origin === "http://localhost:5173" || origin === "http://127.0.0.1:5173")
  );
}

async function signup(request: Request, deps: Dependencies, signal: AbortSignal) {
  if (!localAdmission(request)) return failure(403, "forbidden", "Registration not permitted");
  const key = request.headers.get("CF-Connecting-IP") || "local";
  const limit = await deps.limit(key);
  if (limit.success !== true) return failure(429, "rate_limited", "Try again in a minute");
  if (signal.aborted) return unavailable();
  if (new URL(request.url).search) return failure(400, "invalid_request", "Unexpected query");
  const type = request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json" || request.headers.has("Content-Encoding")) {
    return failure(415, "unsupported_type", "Expected uncompressed JSON");
  }

  const result = await readSubmission(request, signal);
  if (signal.aborted) return unavailable();
  if (result.status === 413) return failure(413, "too_large", "Request too large");
  if (result.status === 400) return failure(400, "invalid_email", "Enter a valid email address");
  if (result.status === 403) return rejected();
  const verdict = await deps.verify(result.token, signal);
  if (signal.aborted || verdict === "unavailable") return unavailable();
  if (verdict !== "verified") return rejected();
  const saved = await deps.insert(REGISTER, result.email);
  if (saved.success !== true) return unavailable();
  return Response.json(
    { data: { registered: true } },
    { headers: { "Cache-Control": "no-store" } },
  );
}

async function handleSignup(request: Request, deps: Dependencies) {
  const controller = new AbortController();
  const expired = new Promise<Response>((resolve) => {
    controller.signal.addEventListener("abort", () => resolve(unavailable()), { once: true });
  });
  const cancel = () => controller.abort();
  const timeout = setTimeout(cancel, 6000);
  request.signal.addEventListener("abort", cancel, { once: true });
  try {
    if (request.signal.aborted) return unavailable();
    return await Promise.race([signup(request, deps, controller.signal), expired]);
  } finally {
    clearTimeout(timeout);
    request.signal.removeEventListener("abort", cancel);
  }
}

export function createWaitlistApp(deps: Dependencies) {
  const app = new Hono();
  app.onError(unavailable);
  app.post(PATH, (c) => handleSignup(c.req.raw, deps));
  app.all(PATH, () => failure(405, "method_not_allowed", "POST required"));
  app.notFound(() => failure(404, "not_found", "Route not found"));
  return app;
}
