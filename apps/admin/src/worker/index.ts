import { createClerkClient } from "@clerk/backend";
import { createAdminBffApp, parseAdminUserIds } from "./app";
import type { AdminBffEnv, VerifiedAdminSession } from "./types";

async function verifyClerkAdminSession(
  request: Request,
  env: AdminBffEnv,
): Promise<VerifiedAdminSession | null> {
  if (!env.CLERK_SECRET_KEY) {
    return null;
  }

  try {
    const clerk = createClerkClient({
      secretKey: env.CLERK_SECRET_KEY,
      publishableKey: env.CLERK_PUBLISHABLE_KEY,
    });
    // Session verification needs the headers, never the submitted address or search terms.
    const url = new URL(request.url);
    url.search = "";
    const credentials = new Request(url, { method: request.method, headers: request.headers });
    const state = await clerk.authenticateRequest(credentials);
    if (!state.isSignedIn) {
      return null;
    }
    const auth = state.toAuth();
    if (!auth.userId) {
      return null;
    }

    const adminIds = parseAdminUserIds(env.ADMIN_USER_IDS);
    return {
      userId: auth.userId,
      isAdmin: adminIds.has(auth.userId),
    };
  } catch {
    return null;
  }
}

export default {
  fetch(request: Request, env: AdminBffEnv): Response | Promise<Response> {
    const app = createAdminBffApp({
      verifySession: (req) => verifyClerkAdminSession(req, env),
      sdrApi: env.SDR_API,
      waitlist: env.WAITLIST_ADMIN,
    });
    return app.fetch(request);
  },
};
