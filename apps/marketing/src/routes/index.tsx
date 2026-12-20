import { Button, Card } from "@staleco/sdr-design-system";
import { createFileRoute } from "@tanstack/react-router";
import styles from "./index.module.css";

export const Route = createFileRoute("/")({
  component: MarketingHomePage,
});

export function MarketingHomePage() {
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <p className={styles.eyebrow}>Systems &amp; Data Reference</p>
        <h1 className={styles.title}>Decision-oriented reference for engineers and AI agents.</h1>
        <p className={styles.subtitle}>
          Access SDR over authenticated HTTP, CLI, and MCP with scoped API keys managed from your
          SDR account.
        </p>
        <div className={styles.actions}>
          <Button>Get an SDR Account</Button>
          <Button variant="secondary">Explore Capabilities</Button>
        </div>
      </section>

      <section className={styles.grid} aria-label="Platform highlights">
        <Card>
          <h2 className={styles.cardTitle}>Authenticated API &amp; MCP</h2>
          <p className={styles.cardBody}>
            Query curated data structures, algorithms, and systems architecture patterns with
            verified examples.
          </p>
        </Card>
        <Card>
          <h2 className={styles.cardTitle}>Scoped API Keys</h2>
          <p className={styles.cardBody}>
            Provision and revoke least-privilege credentials for local CLIs, editor agents, and CI
            tooling.
          </p>
        </Card>
      </section>
    </main>
  );
}
