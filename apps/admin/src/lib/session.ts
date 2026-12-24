import { ApiError } from "@staleco/sdr-api-client";
import { type QueryClient, queryOptions } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import { buildAdminSignInUrl } from "./accounts-url";
import { adminApiClient } from "./api";
import { adminBffKeys } from "./query-keys";

export interface AdminContext {
  queryClient: QueryClient;
  userId: string | null;
}

export function identityQuery(userId: string | null) {
  return queryOptions({
    queryKey: adminBffKeys.me(),
    retry: false,
    staleTime: 15000,
    refetchOnWindowFocus: "always",
    queryFn: async ({ signal }) => {
      const identity = await adminApiClient.getAdminMe(signal);
      if (!userId || identity?.userId !== userId || identity.role !== "admin") {
        throw new ApiError(403, "forbidden", "Admin access required");
      }
      return identity;
    },
  });
}

export async function requireAdmin({ queryClient, userId }: AdminContext, path: string) {
  if (!userId) throw redirect({ href: buildAdminSignInUrl(path) });
  try {
    await queryClient.fetchQuery(identityQuery(userId));
  } catch (error) {
    throw new ApiError(
      error instanceof ApiError ? error.status : 503,
      "denied",
      "Access unavailable",
    );
  }
}
