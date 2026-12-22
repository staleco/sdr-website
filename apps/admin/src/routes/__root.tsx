import { useClerk } from "@clerk/clerk-react";
import { ApiError } from "@staleco/sdr-api-client";
import { Button, InlineAlert, ThemeToggle } from "@staleco/sdr-components";
import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, createRootRouteWithContext } from "@tanstack/react-router";
import { buildAdminSignInUrl } from "../lib/accounts-url";
import { type AdminContext, identityQuery, requireAdmin } from "../lib/session";
import styles from "./index.module.css";

export const Route = createRootRouteWithContext<AdminContext>()({
  beforeLoad: ({ context, location }) => requireAdmin(context, location.pathname),
  component: AdminRootLayout,
  pendingMs: 0,
  pendingComponent: () => <output>Checking admin access…</output>,
  errorComponent: AccessError,
});

function AccessError({ error }: { error: unknown }) {
  const status = error instanceof ApiError ? error.status : 503;
  return (
    <main className={styles.main}>
      <InlineAlert tone="error">
        {status === 403 ? "Admin access required." : "We couldn't verify your admin session."}
      </InlineAlert>
      <a href={buildAdminSignInUrl(window.location.pathname)}>Sign in with an admin account</a>
    </main>
  );
}

function AdminRootLayout() {
  const { userId } = Route.useRouteContext();
  const { signOut } = useClerk();
  const identity = useQuery(identityQuery(userId));
  if (identity.isError) return <AccessError error={identity.error} />;
  if (!identity.data) return <output>Checking admin access…</output>;
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.brand}>SDR Admin</span>
        <nav className={styles.nav} aria-label="Primary">
          <Link to="/" className={styles.link} activeOptions={{ exact: true }}>
            Operations
          </Link>
          <Link to="/waitlist" className={styles.link}>
            Waitlist
          </Link>
        </nav>
        <div className={styles.nav}>
          <ThemeToggle />
          <Button variant="outline" onClick={() => signOut({ redirectUrl: buildAdminSignInUrl() })}>
            Sign out
          </Button>
        </div>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
