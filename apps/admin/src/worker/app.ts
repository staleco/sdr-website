import type {
  AdminSessionResponse,
  ApiDataEnvelope,
  ApiErrorEnvelope,
  HealthResponse,
} from "@staleco/sdr-api-client";
import { Hono } from "hono";
import type { AdminBffDependencies } from "./types";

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
  const app = new Hono();

  app.get("/api/health", (c) => {
    const body: ApiDataEnvelope<HealthResponse> = {
      data: { status: "ok", service: "sdr-admin-bff" },
    };
    return c.json(body, 200);
  });

  app.get("/api/admin/me", async (c) => {
    const session = await deps.verifySession(c.req.raw);
    if (!session) {
      return c.json(errorResponse("unauthorized", "Authentication required"), 401);
    }
    if (!session.isAdmin) {
      return c.json(errorResponse("forbidden", "Admin access required"), 403);
    }

    const body: ApiDataEnvelope<AdminSessionResponse> = {
      data: { userId: session.userId, role: "admin" },
    };
    return c.json(body, 200);
  });

  app.all("/api/*", (c) => {
    return c.json(errorResponse("not_found", "API route not found"), 404);
  });

  return app;
}
