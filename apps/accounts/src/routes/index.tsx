import { LinkButton } from "@staleco/sdr-components";
import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "../components/AccountLayout";
import { authPageUrl } from "../lib/redirect";
import styles from "./index.module.css";

export const Route = createFileRoute("/")({
  component: AccountsIndexPage,
});

function AccountsIndexPage() {
  const { redirect_url } = Route.useSearch();

  return (
    <AccountLayout page="landing">
      <p className={styles.purpose}>
        Compare data structures and algorithms to explain why a design fits your workload.
      </p>
      <div className={styles.actions}>
        <LinkButton
          className={styles.primary}
          href={authPageUrl("/sign-in", redirect_url)}
          variant="paper"
        >
          Sign in <span aria-hidden="true">→</span>
        </LinkButton>
        <LinkButton
          className={styles.secondary}
          href={authPageUrl("/sign-up", redirect_url)}
          variant="secondary"
        >
          Create account <span aria-hidden="true">→</span>
        </LinkButton>
      </div>
    </AccountLayout>
  );
}
