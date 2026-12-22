import type {
  AdminSessionResponse,
  ApiDataEnvelope,
  ApiErrorEnvelope,
  HealthResponse,
} from "@staleco/sdr-api-client";
import { Hono } from "hono";
import type { AdminBffDependencies } from "./types";
import { handleReview } from "./waitlist";

function errorResponse(code: string, message: string): ApiErrorEnvelope {
  return { error: { code, message } };
}

export function parseAdminUserIds(raw?: string): ReadonlySet<string> {
  if (!raw) {
    return new Set();
  }
  return new Set(
    raw
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0),
  );
}

export function createAdminBffApp(deps: AdminBffDependencies) {
  const app = new Hono<{ Variables: { actor: string } }>();
  app.onError((_error, c) => c.json(errorResponse("unavailable", "Service unavailable"), 503));

  app.get("/api/health", (c) => {
    const body: ApiDataEnvelope<HealthResponse> = {
      data: { status: "ok", service: "sdr-admin-bff" },
    };
    return c.json(body, 200);
  });

  app.use("/api/admin/*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    const session = await deps.verifySession(c.req.raw).catch(() => null);
    if (!session?.userId) {
      return c.json(errorResponse("unauthorized", "Authentication required"), 401);
    }
    if (!session.isAdmin) {
      return c.json(errorResponse("forbidden", "Admin access required"), 403);
    }

    c.set("actor", session.userId);
    await next();
  });

  app.get("/api/admin/me", (c) => {
    const body: ApiDataEnvelope<AdminSessionResponse> = {
      data: { userId: c.get("actor"), role: "admin" },
    };
    return c.json(body, 200);
  });

  for (const action of ["search", "add", "invite", "resend", "remove"] as const) {
    app.post(`/api/admin/waitlist/${action}`, (c) =>
      handleReview(c.req.raw, action, c.get("actor"), deps.waitlist),
    );
  }

  app.all("/api/*", (c) => {
    return c.json(errorResponse("not_found", "API route not found"), 404);
  });

  return app;
}
