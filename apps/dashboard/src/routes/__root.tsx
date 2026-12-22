import { useClerk, useUser } from "@clerk/clerk-react";
import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, createRootRouteWithContext } from "@tanstack/react-router";
import { DashboardShell } from "../components/DashboardShell";
import { SessionError, SessionNotice } from "../components/SessionNotice";
import { buildAccountsSignInUrl } from "../lib/accounts-url";
import { type DashboardRouterContext, requireSession, sessionQuery } from "../lib/session";

export const Route = createRootRouteWithContext<DashboardRouterContext>()({
  beforeLoad: ({ context, location }) => requireSession(context, location),
  component: DashboardRootLayout,
  pendingMs: 0,
  pendingMinMs: 0,
  pendingComponent: () => <SessionNotice>Verifying your session…</SessionNotice>,
  errorComponent: SessionError,
  notFoundComponent: () => (
    <SessionNotice>
      Page not found. <Link to="/">Go to Overview</Link>
    </SessionNotice>
  ),
});

function DashboardRootLayout() {
  const { session } = Route.useRouteContext();
  const { user } = useUser();
  const { signOut } = useClerk();
  const identity = useQuery(sessionQuery(session));
  if (identity.isError) return <SessionError error={identity.error} />;
  if (!identity.data || !user || user.id !== identity.data.userId) {
    return <SessionNotice>Loading your profile…</SessionNotice>;
  }

  return (
    <DashboardShell
      name={user.fullName || user.username || "Personal workspace"}
      detail={user.primaryEmailAddress?.emailAddress ?? ""}
      onSignOut={() => signOut({ redirectUrl: buildAccountsSignInUrl() })}
    >
      <Outlet />
    </DashboardShell>
  );
}
