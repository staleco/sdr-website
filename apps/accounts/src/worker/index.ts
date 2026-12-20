import { createClerkClient } from "@clerk/backend";
import { createBffApp } from "./app";
import type { BffEnv, VerifiedSession } from "./types";

async function verifyClerkSession(request: Request, env: BffEnv): Promise<VerifiedSession | null> {
  if (!env.CLERK_SECRET_KEY) {
    return null;
  }

  try {
    const clerk = createClerkClient({
      secretKey: env.CLERK_SECRET_KEY,
      publishableKey: env.CLERK_PUBLISHABLE_KEY,
    });
    const state = await clerk.authenticateRequest(request);
    if (!state.isSignedIn) {
      return null;
    }
    const auth = state.toAuth();
    if (!auth.userId) {
      return null;
    }
    return { userId: auth.userId };
  } catch {
    return null;
  }
}

export default {
  fetch(request: Request, env: BffEnv): Response | Promise<Response> {
    const app = createBffApp({
      verifySession: (req) => verifyClerkSession(req, env),
      sdrApi: env.SDR_API,
    });
    return app.fetch(request);
  },
};
