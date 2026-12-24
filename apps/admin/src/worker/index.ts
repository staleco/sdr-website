import { verifyClerkSession } from "@staleco/sdr-bff-auth";
import { createAdminBffApp, parseAdminUserIds } from "./app";
import type { AdminBffEnv, VerifiedAdminSession } from "./types";

async function verifyClerkAdminSession(
  request: Request,
  env: AdminBffEnv,
): Promise<VerifiedAdminSession | null> {
  const session = await verifyClerkSession(request, env, {
    app: "admin",
    origin: env.ADMIN_ORIGIN,
  });
  if (!session) return null;
  const { userId } = session;
  return { userId, isAdmin: parseAdminUserIds(env.ADMIN_USER_IDS).has(userId) };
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
