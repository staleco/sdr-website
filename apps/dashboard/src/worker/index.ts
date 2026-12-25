import { verifyClerkSession } from "@staleco/sdr-bff-auth";
import { createBffApp } from "./app";
import type { BffEnv } from "./types";

export default {
  fetch(request: Request, env: BffEnv): Response | Promise<Response> {
    const app = createBffApp({
      verifySession: (req) =>
        verifyClerkSession(req, env, { app: "dashboard", origin: env.DASHBOARD_ORIGIN }),
      sdrApi: env.SDR_API,
      analytics: {
        enabled: env.DASHBOARD_ANALYTICS === "true",
        region: env.POSTHOG_REGION,
        projectToken: env.POSTHOG_PROJECT_TOKEN,
        idSecret: env.ANALYTICS_ID_SECRET,
      },
    });
    return app.fetch(request);
  },
};
