import { useAuth } from "@clerk/clerk-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { useState } from "react";
import { SessionNotice } from "./components/SessionNotice";
import { createDashboardRouter } from "./lib/router";
import type { Session } from "./lib/session";

// A session switch must discard both the router's matches and the query cache.
function SessionRouter({ session }: { session: Session | null }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { gcTime: 60_000 } },
      }),
  );
  const [router] = useState(() => createDashboardRouter({ queryClient, session }));

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

export function DashboardApp() {
  const auth = useAuth();
  if (!auth.isLoaded) return <SessionNotice>Loading sign-in…</SessionNotice>;
  const session = auth.isSignedIn ? { userId: auth.userId, sessionId: auth.sessionId } : null;
  return (
    <SessionRouter
      key={session ? `${session.userId}:${session.sessionId}` : "signed-out"}
      session={session}
    />
  );
}
