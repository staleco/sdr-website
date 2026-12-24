import { verifyClerkSession } from "@staleco/sdr-bff-auth";
import { createBffApp } from "./app";
import type { BffEnv } from "./types";

export default {
  fetch(request: Request, env: BffEnv): Response | Promise<Response> {
    const app = createBffApp({
      verifySession: (req) =>
        verifyClerkSession(req, env, { app: "dashboard", origin: env.DASHBOARD_ORIGIN }),
      sdrApi: env.SDR_API,
    });
    return app.fetch(request);
  },
};
