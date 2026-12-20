import { Card, LinkButton, Pill } from "@staleco/sdr-components";
import { Link, createFileRoute } from "@tanstack/react-router";
import { SignalBand } from "../components/SignalBand";
import { buildAccountsHref } from "../lib/accounts-url";
import styles from "./index.module.css";

export const Route = createFileRoute("/")({
  component: MarketingHomePage,
});

export function MarketingHomePage() {
  const signInHref = buildAccountsHref("/sign-in");

  return (
    <>
      <section className={styles.hero}>
        <div className={styles.heroFrame}>
          <span className={styles.reticleTopLeft} aria-hidden="true" />
          <span className={styles.reticleBottomRight} aria-hidden="true" />

          <div className={styles.statusRow}>
            <Pill tone="neutral">
              <span className={styles.beacon} aria-hidden="true" />
              API · CLI · MCP
            </Pill>
            <Pill tone="outline">ACCOUNT AUTHENTICATED</Pill>
          </div>

          <h1 className={styles.title}>
            Systems &amp; Data Reference, built for{" "}
            <span className={styles.accentPhrase}>
              real decisions.
              <svg
                className={styles.brushUnderline}
                viewBox="0 0 220 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 8.5C58 3.2 146 2.8 217 6.5"
                  stroke="currentColor"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p className={styles.subtitle}>
            Curated data structures, algorithms, and systems architecture trade-offs delivered over
            an authenticated HTTP API, an offline-first Go CLI, and an account-scoped MCP server.
          </p>

          <div className={styles.actions}>
            <LinkButton variant="primary" href={signInHref}>
              Get an SDR Account →
            </LinkButton>
            <Link to="/capabilities" className={styles.secondaryNavLink}>
              Explore Capabilities
            </Link>
          </div>
        </div>
      </section>

      <SignalBand
        index="01"
        title="Three Technical Pillars"
        summary="Every catalog entry pairs Big-O complexity, verified multi-language examples, and explicit when-to-use vs. when-to-avoid guidance."
      >
        <div className={styles.pillarGrid}>
          <Card bevel="mint">
            <div className={styles.cardHeader}>
              <Pill tone="mint">DATA STRUCTURE</Pill>
              <span className={styles.monoSpec}>O(1) · O(log n)</span>
            </div>
            <h3 className={styles.cardTitle}>Data Structures</h3>
            <p className={styles.cardBody}>
              Hash tables, balanced trees, heaps, tries, and probabilistic structures with memory
              locality and collision trade-offs.
            </p>
            <p className={styles.monoSpec}>slug: hash-table · 3+ variants</p>
          </Card>

          <Card bevel="pink">
            <div className={styles.cardHeader}>
              <Pill tone="pink">ALGORITHM</Pill>
              <span className={styles.monoSpec}>TS · PY · GO</span>
            </div>
            <h3 className={styles.cardTitle}>Algorithms</h3>
            <p className={styles.cardBody}>
              Graph traversal, shortest path, sorting, and dynamic programming patterns backed by
              deterministic, executable examples.
            </p>
            <p className={styles.monoSpec}>slug: dijkstra · verified output</p>
          </Card>

          <Card bevel="gold">
            <div className={styles.cardHeader}>
              <Pill tone="gold">ARCHITECTURE</Pill>
              <span className={styles.monoSpec}>SYSTEMS</span>
            </div>
            <h3 className={styles.cardTitle}>Systems Architecture</h3>
            <p className={styles.cardBody}>
              Decision-oriented distributed patterns covering caching, backpressure, consistency,
              and failure boundaries.
            </p>
            <p className={styles.monoSpec}>slug: rate-limiting · tradeoffs</p>
          </Card>
        </div>
      </SignalBand>

      <SignalBand
        index="02"
        title="Built for Humans & AI Agents"
        summary="Use the same account-scoped credentials across terminal workflows, service integrations, and MCP-enabled editors."
      >
        <div className={styles.pillarGrid}>
          <Card>
            <h3 className={styles.cardTitle}>Authenticated HTTP API</h3>
            <p className={styles.cardBody}>
              Filter concepts by category, difficulty, tag, language, or free-text query over
              versioned JSON endpoints.
            </p>
            <pre className={styles.codePreview}>GET /api/v1/concepts?category=data-structure</pre>
          </Card>

          <Card>
            <h3 className={styles.cardTitle}>Go + Charm CLI</h3>
            <p className={styles.cardBody}>
              Query the embedded dataset offline or point at your SDR account with machine-readable
              JSON output.
            </p>
            <pre className={styles.codePreview}>sdr get hash-table --lang go --json</pre>
          </Card>

          <Card>
            <h3 className={styles.cardTitle}>Scoped MCP Server</h3>
            <p className={styles.cardBody}>
              Connect coding agents over remote HTTP or local stdio with dedicated{" "}
              <code>mcp:connect</code> API key scopes.
            </p>
            <pre className={styles.codePreview}>POST /mcp · scope: mcp:connect</pre>
          </Card>
        </div>
      </SignalBand>

      <SignalBand
        index="03"
        title="Private by Design"
        summary="Every API and MCP call requires an SDR account and a scoped API key—managed directly from the SDR Accounts portal."
      >
        <Card className={styles.notesCard}>
          <p className={styles.notesLabel}>NOTES MODE · ACCESS MODEL</p>
          <p className={styles.notesCopy}>
            Mint separate least-privilege keys for your laptop CLI, editor MCP agent, and CI—view
            usage telemetry per key and revoke instantly when rotating!
          </p>
          <div>
            <Link to="/access" className={styles.secondaryNavLink}>
              Read Access &amp; Security Overview →
            </Link>
          </div>
        </Card>
      </SignalBand>

      <section className={styles.paperBand}>
        <div className={styles.paperInner}>
          <div>
            <p className={styles.paperEyebrow}>ACCOUNTS PORTAL · READY IN SECONDS</p>
            <h2 className={styles.paperHeading}>
              Create your SDR account and mint your first key.
            </h2>
            <p className={styles.paperCopy}>
              Sign in with Clerk, generate scoped SDR credentials with one-time secret reveal, and
              start querying immediately.
            </p>
          </div>
          <LinkButton variant="paper" href={signInHref}>
            Open Accounts Portal →
          </LinkButton>
        </div>
      </section>
    </>
  );
}
