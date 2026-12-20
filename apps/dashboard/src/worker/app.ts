import type {
  AccountSessionResponse,
  ApiDataEnvelope,
  ApiErrorEnvelope,
  HealthResponse,
} from "@staleco/sdr-api-client";
import { Hono } from "hono";
import type { BffDependencies } from "./types";

function errorResponse(code: string, message: string): ApiErrorEnvelope {
  return { error: { code, message } };
}

export function createBffApp(deps: BffDependencies) {
  const app = new Hono();

  app.get("/api/health", (c) => {
    const body: ApiDataEnvelope<HealthResponse> = {
      data: { status: "ok", service: "sdr-dashboard-bff" },
    };
    return c.json(body, 200);
  });

  app.get("/api/me", async (c) => {
    const session = await deps.verifySession(c.req.raw);
    if (!session) {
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
