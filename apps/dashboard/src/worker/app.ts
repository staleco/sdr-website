import type { ApiDataEnvelope, ApiErrorEnvelope, HealthResponse } from "@staleco/sdr-api-client";
import { Hono, type MiddlewareHandler } from "hono";
import { handleAnalyticsEvent } from "./analytics";
import {
  handleAccountMe,
  handleCreateKey,
  handleListKeys,
  handleRevokeKey,
  handleUsage,
} from "./sdr-api";
import type { BffDependencies, VerifiedSession, VerifySessionFn } from "./types";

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

function errorResponse(code: string, message: string): ApiErrorEnvelope {
  return { error: { code, message } };
}

function sessionMiddleware(
  verifySession: VerifySessionFn,
): MiddlewareHandler<{ Variables: { userId: string } }> {
  return async (c, next) => {
    c.header("Cache-Control", "no-store");
    let session: VerifiedSession | null;
    try {
      session = await verifySession(c.req.raw);
    } catch {
      // Keep verifier exceptions out of Hono's default error logger.
      session = null;
    }
    if (!session?.userId) {
      return c.json(errorResponse("unauthorized", "Authentication required"), 401);
    }
    c.set("userId", session.userId);
    await next();
  };
}

export function createBffApp(deps: BffDependencies) {
  const app = new Hono<{ Variables: { userId: string } }>();
  app.use("*", async (c, next) => {
    await next();
    applySecurityHeaders(c.res.headers);
  });
  app.onError((_error, c) => {
    c.header("Cache-Control", "no-store");
    applySecurityHeaders(c.res.headers);
    return c.json(errorResponse("unavailable", "Service unavailable"), 503);
  });

  app.get("/api/health", (c) => {
    const body: ApiDataEnvelope<HealthResponse> = {
      data: { status: "ok", service: "sdr-dashboard-bff" },
    };
    return c.json(body, 200);
  });

  const requireSession = sessionMiddleware(deps.verifySession);
  for (const path of [
    "/api/me",
    "/api/keys",
    "/api/keys/*",
    "/api/usage",
    "/api/analytics",
  ] as const) {
    app.use(path, requireSession);
  }

  app.get("/api/me", (c) => handleAccountMe(c.req.raw, c.get("userId"), deps.sdrApi));

  app.get("/api/keys", (c) => handleListKeys(c.req.raw, c.get("userId"), deps.sdrApi));
  app.post("/api/keys", (c) => handleCreateKey(c.req.raw, c.get("userId"), deps.sdrApi));
  app.delete("/api/keys/:id", (c) =>
    handleRevokeKey(c.req.raw, c.req.param("id"), c.get("userId"), deps.sdrApi),
  );
  app.get("/api/usage", (c) => handleUsage(c.req.raw, c.get("userId"), deps.sdrApi));
  app.post("/api/analytics", (c) =>
    handleAnalyticsEvent(c.req.raw, c.get("userId"), deps.sdrApi, deps.analytics),
  );

  app.all("/api/*", (c) => {
    return c.json(errorResponse("not_found", "API route not found"), 404);
  });

  return app;
}
