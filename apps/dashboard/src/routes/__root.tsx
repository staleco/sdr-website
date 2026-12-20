import type { QueryClient } from "@tanstack/react-query";
import { Link, Outlet, createRootRouteWithContext } from "@tanstack/react-router";
import { buildAccountsSignInUrl } from "../lib/accounts-url";
import styles from "./index.module.css";

export interface DashboardRouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<DashboardRouterContext>()({
  component: DashboardRootLayout,
});

function DashboardRootLayout() {
  const signInHref = buildAccountsSignInUrl(
    typeof window !== "undefined" ? window.location.origin : undefined,
  );

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.brand}>SDR Dashboard</span>
        <nav className={styles.nav} aria-label="Primary">
          <Link to="/" className={styles.link}>
            Overview
          </Link>
          <a href={signInHref} className={styles.link}>
            Sign In
          </a>
        </nav>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
