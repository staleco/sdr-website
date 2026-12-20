import type { QueryClient } from "@tanstack/react-query";
import { Link, Outlet, createRootRouteWithContext } from "@tanstack/react-router";
import { buildAdminSignInUrl } from "../lib/accounts-url";
import styles from "./index.module.css";

export interface AdminRouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<AdminRouterContext>()({
  component: AdminRootLayout,
});

function AdminRootLayout() {
  const signInHref = buildAdminSignInUrl(
    typeof window !== "undefined" ? window.location.origin : undefined,
  );

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.brand}>SDR Admin</span>
        <nav className={styles.nav} aria-label="Primary">
          <Link to="/" className={styles.link}>
            Operations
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
