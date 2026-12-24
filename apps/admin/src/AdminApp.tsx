import { useAuth } from "@clerk/clerk-react";
import { ApiError } from "@staleco/sdr-api-client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { type MutableRefObject, useEffect, useRef, useState } from "react";
import { AdminAccess } from "./AdminAccess";
import type { AdminContext } from "./lib/session";
import { routeTree } from "./routeTree.gen";

function adminRouter(context: AdminContext) {
  return createRouter({ routeTree, context });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof adminRouter>;
  }
}

function SessionRouter({
  userId,
  sessionKey,
  active,
}: {
  userId: string | null;
  sessionKey: string;
  active: MutableRefObject<{ key: string; client: QueryClient } | null>;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            gcTime: 0,
            retry: (count, error) => count < 1 && error instanceof ApiError && error.status >= 500,
          },
          mutations: { gcTime: 0, retry: false, networkMode: "always" },
        },
      }),
  );
  const [router] = useState(() => adminRouter({ queryClient, userId }));
  useEffect(() => {
    if (active.current && active.current.key !== sessionKey) {
      void active.current.client.cancelQueries();
    }
    active.current = { key: sessionKey, client: queryClient };
  }, [active, sessionKey, queryClient]);
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

export function AdminApp() {
  const auth = useAuth();
  const active = useRef<{ key: string; client: QueryClient } | null>(null);
  if (!auth.isLoaded) return <AdminAccess state="loading" />;
  const sessionKey =
    auth.userId && auth.sessionId ? `${auth.userId}:${auth.sessionId}` : "signed-out";
  // Session changes discard all route matches, search inputs and in-memory results.
  return (
    <SessionRouter key={sessionKey} userId={auth.userId} sessionKey={sessionKey} active={active} />
  );
}
