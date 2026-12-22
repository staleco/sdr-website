import { Card, LinkButton, Pill } from "@staleco/sdr-components";
import { createFileRoute } from "@tanstack/react-router";
import { SignalBand } from "../components/SignalBand";
import { buildAccountsHref } from "../lib/accounts-url";
import styles from "./capabilities.module.css";

export const Route = createFileRoute("/capabilities")({
  component: CapabilitiesPage,
});

export function CapabilitiesPage() {
  const signInHref = buildAccountsHref("/sign-in");
  return (
    <>
      <section className={styles.headerBand}>
        <div className={styles.headerInner}>
          <div>
            <Pill tone="mint">CAPABILITIES · API / CLI / MCP</Pill>
          </div>
          <h1 className={styles.title}>One decision-oriented catalog, three ways to query it.</h1>
          <p className={styles.lead}>
            SDR pairs structured Big-O complexity, explicit trade-offs, and verified executable
            examples across TypeScript, Python, and Go—delivered over HTTP, CLI, and MCP.
          </p>
        </div>
      </section>

      <SignalBand
        index="01"
        title="Authenticated HTTP API"
        summary="Versioned /api/v1/* JSON endpoints protected by per-account API keys and per-key rate limits."
      >
        <div className={styles.stack}>
          <Card bevel="mint">
            <div className={styles.pillRow}>
              <Pill tone="mint">GET /api/v1/concepts</Pill>
              <Pill tone="neutral">Authorization: Bearer</Pill>
              <Pill tone="neutral">X-API-Key</Pill>
            </div>
            <h3 className={styles.cardTitle}>Composable Filtering &amp; Stable Slugs</h3>
            <p className={styles.body}>
              Filter by <code>category</code>, <code>difficulty</code>, <code>tag</code>,{" "}
              <code>lang</code>, or full-text <code>q</code>, or look up individual concept and
              variant slugs directly.
            </p>
            <pre className={styles.codeBlock}>{`curl -H "Authorization: Bearer sdr_dev_key_1" \\
  "https://api.sdr.example/api/v1/concepts/hash-table?lang=typescript"`}</pre>
          </Card>
        </div>
      </SignalBand>

      <SignalBand
        index="02"
        title="Offline-First Go + Charm CLI"
        summary="Fast terminal ergonomics with an embedded local dataset and optional remote API mode."
      >
        <div className={styles.stack}>
          <Card bevel="pink">
            <div className={styles.pillRow}>
              <Pill tone="pink">sdr CLI</Pill>
              <Pill tone="neutral">Offline Embedded</Pill>
              <Pill tone="neutral">--json Output</Pill>
            </div>
            <h3 className={styles.cardTitle}>Built for Interactive &amp; Scripted Workflows</h3>
            <p className={styles.body}>
              Browse interactively in a TTY or emit clean unstyled JSON on <code>stdout</code> for
              shell pipelines. Point <code>--api-url</code> and <code>SDR_API_KEY</code> at your
              account for live remote queries.
            </p>
            <pre
              className={styles.codeBlock}
            >{`sdr list --category algorithm --difficulty intermediate
sdr get binary-search --lang go --json`}</pre>
          </Card>
        </div>
      </SignalBand>

      <SignalBand
        index="03"
        title="Scoped MCP Server"
        summary="Give coding agents structured lookup and comparison tools without hallucinated complexity tables."
      >
        <div className={styles.stack}>
          <Card bevel="gold">
            <div className={styles.pillRow}>
              <Pill tone="gold">POST /mcp</Pill>
              <Pill tone="neutral">scope: mcp:connect</Pill>
              <Pill tone="neutral">HTTP + stdio</Pill>
            </div>
            <h3 className={styles.cardTitle}>Least-Privilege AI Tooling</h3>
            <p className={styles.body}>
              Mint a dedicated API key carrying the <code>mcp:connect</code> scope so editor agents
              can query SDR over remote HTTP or local stdio with isolated rate limits and usage
              telemetry.
            </p>
            <pre className={styles.codeBlock}>SDR_API_KEY=sdr_dev_key_1 sdr-mcp --stdio</pre>
          </Card>

          {signInHref && (
            <div>
              <LinkButton variant="primary" href={signInHref}>
                Sign in to Mint Scoped Keys →
              </LinkButton>
            </div>
          )}
        </div>
      </SignalBand>
    </>
  );
}
