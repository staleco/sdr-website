import { createClerkClient } from "@clerk/backend";
import { createAdminBffApp, parseAdminUserIds } from "./app";
import type { AdminBffEnv, VerifiedAdminSession } from "./types";

function credentialsOnly(request: Request) {
  const url = new URL(request.url);
  url.search = "";
  url.hash = "";
  const headers = new Headers();
  for (const name of ["cookie", "authorization", "origin", "accept", "sec-fetch-dest"]) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  return new Request(url, { method: request.method, headers });
}

async function verifyClerkAdminSession(
  request: Request,
  env: AdminBffEnv,
): Promise<VerifiedAdminSession | null> {
  if (!env.CLERK_SECRET_KEY?.trim()) {
    return null;
  }

  try {
    const clerk = createClerkClient({
      secretKey: env.CLERK_SECRET_KEY,
      publishableKey: env.CLERK_PUBLISHABLE_KEY,
    });
    const state = await clerk.authenticateRequest(credentialsOnly(request));
    if (state.status !== "signed-in" || !state.isSignedIn) {
      return null;
    }
    const { userId, sessionId, sessionStatus, sessionClaims } = state.toAuth();
    // Clerk may omit sts. If present, only an active session can proceed.
    if (
      typeof userId !== "string" ||
      !/^\S+$/.test(userId) ||
      typeof sessionId !== "string" ||
      !/^\S+$/.test(sessionId) ||
      sessionClaims?.sub !== userId ||
      sessionClaims.sid !== sessionId ||
      (sessionStatus !== null && sessionStatus !== "active") ||
      (sessionClaims.sts !== undefined && sessionClaims.sts !== "active")
    ) {
      return null;
    }

    return { userId, isAdmin: parseAdminUserIds(env.ADMIN_USER_IDS).has(userId) };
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
