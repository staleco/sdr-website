import { Card, LinkButton } from "@staleco/sdr-components";
import { createFileRoute } from "@tanstack/react-router";
import { resolveDashboardUrl } from "../lib/redirect";
import styles from "./index.module.css";

export const Route = createFileRoute("/")({
  component: AccountsIndexPage,
});

function AccountsIndexPage() {
  const dashboardUrl = resolveDashboardUrl(
    import.meta.env.VITE_DASHBOARD_URL as string | undefined,
  );

  return (
    <Card>
      <h1 className={styles.heading}>SDR Authentication</h1>
      <p className={styles.muted}>
        Sign in or create your Stale Co. SDR account, then continue to the SDR Dashboard.
      </p>
      <div className={styles.statusRow}>
        <LinkButton href="/sign-in">Sign In</LinkButton>
        <LinkButton href="/sign-up" variant="secondary">
          Sign Up
        </LinkButton>
        <LinkButton href={dashboardUrl} variant="paper">
          Go to Dashboard
        </LinkButton>
      </div>
    </Card>
  );
}
