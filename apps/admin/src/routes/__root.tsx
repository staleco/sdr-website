import { useClerk } from "@clerk/clerk-react";
import { ApiError } from "@staleco/sdr-api-client";
import { Button, useTheme } from "@staleco/sdr-components";
import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, createRootRouteWithContext } from "@tanstack/react-router";
import { AdminAccess, AdminHeader } from "../AdminAccess";
import { buildAdminSignInUrl } from "../lib/accounts-url";
import { type AdminContext, identityQuery, requireAdmin } from "../lib/session";
import styles from "./index.module.css";

export const Route = createRootRouteWithContext<AdminContext>()({
  beforeLoad: ({ context, location }) => requireAdmin(context, location.pathname),
  component: AdminRootLayout,
  pendingMs: 0,
  pendingComponent: () => <AdminAccess state="checking" />,
  errorComponent: AccessError,
});

function AccessError({ error }: { error: unknown }) {
  const denied = error instanceof ApiError && error.status === 403;
  return <AdminAccess state={denied ? "denied" : "unavailable"} />;
}

function SessionControls() {
  const { signOut } = useClerk();
  const { theme, toggleTheme } = useTheme();
  const target = theme === "dark" ? "Light" : "Dark";
  return (
    <div className={styles.controls}>
      <button
        type="button"
        className={styles.theme}
        aria-label={`Switch to ${target.toLowerCase()} theme`}
        onClick={toggleTheme}
      >
        {target}
      </button>
      <Button
        variant="outline"
        className={styles.button}
        onClick={() => signOut({ redirectUrl: buildAdminSignInUrl() })}
      >
        Sign out
      </Button>
    </div>
  );
}

function AdminRootLayout() {
  const { userId } = Route.useRouteContext();
  const identity = useQuery(identityQuery(userId));
  if (identity.isError) return <AccessError error={identity.error} />;
  if (!identity.data) return <AdminAccess state="checking" />;
  return (
    <div className={styles.shell}>
      <AdminHeader>
        <nav className={styles.nav} aria-label="Primary">
          <Link to="/" className={styles.link} activeOptions={{ exact: true }}>
            Operations
          </Link>
          <Link to="/waitlist" className={styles.link}>
            Waitlist
          </Link>
          <Link to="/accounts" className={styles.link}>
            Accounts
          </Link>
        </nav>
        <SessionControls />
      </AdminHeader>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
