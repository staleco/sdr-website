import { createClerkClient } from "@clerk/backend";
import { createBffApp } from "./app";
import type { BffEnv, VerifiedSession } from "./types";

function credentialsOnly(request: Request) {
  const url = new URL(request.url);
  url.search = "";
  url.hash = "";
  const headers = new Headers();
  // Verify existing sessions only. Clerk can otherwise exchange handshake or refresh cookies.
  const cookies = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .filter((part) => /^__(session|client_uat|clerk_db_jwt)(_[\w-]+)?=/.test(part));
  if (cookies?.length) headers.set("cookie", cookies.join("; "));
  for (const name of ["authorization", "origin", "accept", "sec-fetch-dest"]) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  return new Request(url, { method: request.method, headers });
}

async function verifyClerkSession(request: Request, env: BffEnv): Promise<VerifiedSession | null> {
  if (!env.CLERK_SECRET_KEY?.trim() || !env.CLERK_PUBLISHABLE_KEY?.trim()) {
    return null;
  }

  try {
    const clerk = createClerkClient({
      secretKey: env.CLERK_SECRET_KEY,
      publishableKey: env.CLERK_PUBLISHABLE_KEY,
      telemetry: { disabled: true },
    });
    const state = await clerk.authenticateRequest(credentialsOnly(request), {
      acceptsToken: "session_token",
    });
    if (
      state.status !== "signed-in" ||
      !state.isAuthenticated ||
      state.tokenType !== "session_token"
    ) {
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
    return { userId };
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
