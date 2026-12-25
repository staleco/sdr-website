import type {
  AccountSessionResponse,
  ApiDataEnvelope,
  ApiErrorEnvelope,
  HealthResponse,
} from "@staleco/sdr-api-client";
import { Hono } from "hono";
import type { BffDependencies, VerifiedSession } from "./types";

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

export function createBffApp(deps: BffDependencies) {
  const app = new Hono();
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

  app.get("/api/me", async (c) => {
    c.header("Cache-Control", "no-store");
    let session: VerifiedSession | null;
    try {
      session = await deps.verifySession(c.req.raw);
    } catch {
      // Keep verifier exceptions out of Hono's default error logger.
      session = null;
    }
    if (!session?.userId) {
      return c.json(errorResponse("unauthorized", "Authentication required"), 401);
    }

    const body: ApiDataEnvelope<AccountSessionResponse> = {
      data: { userId: session.userId },
    };
    return c.json(body, 200);
  });

  app.all("/api/*", (c) => {
    return c.json(errorResponse("not_found", "API route not found"), 404);
  });

  return app;
}
