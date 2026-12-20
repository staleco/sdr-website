import type { QueryClient } from "@tanstack/react-query";
import { Link, Outlet, createRootRouteWithContext } from "@tanstack/react-router";
import styles from "./index.module.css";

export interface AccountsRouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<AccountsRouterContext>()({
  component: AccountsRootLayout,
});

function AccountsRootLayout() {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.brand}>SDR Accounts</span>
        <nav className={styles.nav} aria-label="Primary">
          <Link to="/" className={styles.link}>
            Overview
          </Link>
          <Link to="/sign-in" className={styles.link}>
            Sign In
          </Link>
        </nav>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
