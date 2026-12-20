import { Link, Outlet, createRootRoute } from "@tanstack/react-router";
import { resolveDashboardUrl } from "../lib/redirect";
import styles from "./index.module.css";

export const Route = createRootRoute({
  component: AccountsRootLayout,
});

function AccountsRootLayout() {
  const dashboardUrl = resolveDashboardUrl(
    import.meta.env.VITE_DASHBOARD_URL as string | undefined,
  );

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.brand}>SDR Accounts</span>
        <nav className={styles.nav} aria-label="Primary">
          <Link to="/sign-in" className={styles.link}>
            Sign In
          </Link>
          <Link to="/sign-up" className={styles.link}>
            Sign Up
          </Link>
          <a href={dashboardUrl} className={styles.link}>
            Dashboard
          </a>
        </nav>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
