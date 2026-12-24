import { ApiError } from "@staleco/sdr-api-client";
import { type QueryClient, queryOptions } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import type { Workspace } from "../settings/workspace";
import { dashboardSignInUrl } from "./accounts-url";
import { apiClient } from "./api";
import { accountKeys } from "./query-keys";

export interface Session {
  userId: string;
  sessionId: string;
}

export interface DashboardRouterContext {
  queryClient: QueryClient;
  session: Session | null;
  workspace?: Workspace;
}

export function sessionQuery({ userId, sessionId }: Session) {
  return queryOptions({
    queryKey: accountKeys.me(sessionId),
    queryFn: async ({ signal }) => {
      const identity = await apiClient.getMe(signal);
      if (!identity?.userId || identity.userId !== userId) {
        throw new ApiError(401, "session_mismatch", "Session could not be verified");
      }
      return identity;
    },
    staleTime: 30_000,
    retry: (count, error) => count < 2 && (!(error instanceof ApiError) || error.status >= 500),
  });
}

export async function requireSession(
  { session, queryClient }: DashboardRouterContext,
  location: { pathname: string; hash: string },
) {
  if (!session) {
    throw redirect({ href: dashboardSignInUrl(location.pathname, location.hash) });
  }
  try {
    await queryClient.fetchQuery(sessionQuery(session));
  } catch (error) {
    // Router boundaries can log thrown errors in development. Keep upstream details private.
    throw new ApiError(
      error instanceof ApiError ? error.status : 503,
      "session_unavailable",
      "Session verification failed",
    );
  }
  return { session };
}
