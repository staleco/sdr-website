import { useAuth } from "@clerk/clerk-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { type MutableRefObject, useEffect, useRef, useState } from "react";
import { DashboardAnalyticsProvider } from "./components/DashboardAnalytics";
import { SessionNotice } from "./components/SessionNotice";
import { createDashboardRouter } from "./lib/router";
import type { Session } from "./lib/session";

// A session switch must discard both the router's matches and the query cache.
function SessionRouter({
  session,
  sessionKey,
  active,
}: {
  session: Session | null;
  sessionKey: string;
  active: MutableRefObject<{ key: string; client: QueryClient } | null>;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { gcTime: 60_000 } },
      }),
  );
  const [router] = useState(() => createDashboardRouter({ queryClient, session }));
  useEffect(() => {
    if (active.current && active.current.key !== sessionKey) {
      void active.current.client.cancelQueries();
    }
    active.current = { key: sessionKey, client: queryClient };
  }, [active, sessionKey, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <DashboardAnalyticsProvider>
        <RouterProvider router={router} />
      </DashboardAnalyticsProvider>
    </QueryClientProvider>
  );
}

export function DashboardApp() {
  const auth = useAuth();
  const active = useRef<{ key: string; client: QueryClient } | null>(null);
  if (!auth.isLoaded) return <SessionNotice>Loading sign-in…</SessionNotice>;
  const session = auth.isSignedIn ? { userId: auth.userId, sessionId: auth.sessionId } : null;
  const sessionKey = session ? `${session.userId}:${session.sessionId}` : "signed-out";
  return (
    <SessionRouter key={sessionKey} session={session} sessionKey={sessionKey} active={active} />
  );
}
