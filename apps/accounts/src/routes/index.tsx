import { Card, LinkButton } from "@staleco/sdr-components";
import { createFileRoute } from "@tanstack/react-router";
import { authPageUrl } from "../lib/redirect";
import styles from "./index.module.css";

export const Route = createFileRoute("/")({
  component: AccountsIndexPage,
});

function AccountsIndexPage() {
  const { redirect_url } = Route.useSearch();

  return (
    <Card>
      <h1 className={styles.heading}>SDR Authentication</h1>
      <p className={styles.muted}>Sign in to your SDR account or create one to get started.</p>
      <div className={styles.statusRow}>
        <LinkButton href={authPageUrl("/sign-in", redirect_url)}>Sign In</LinkButton>
        <LinkButton href={authPageUrl("/sign-up", redirect_url)} variant="secondary">
          Sign Up
        </LinkButton>
      </div>
    </Card>
  );
}
