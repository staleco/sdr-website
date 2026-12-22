import { CodePanel, SplitTileAction, useMediaQuery } from "@staleco/sdr-components";
import { Inventory } from "./Inventory";
import { Metrics } from "./Metrics";
import styles from "./Overview.module.css";
import { Quota, Volume } from "./Usage";
import type { OverviewProps } from "./snapshot";

export function Overview({ snapshot }: OverviewProps) {
  return (
    <>
      <header className={styles.heading}>
        <div>
          <h1>Dashboard</h1>
          {snapshot?.workspace ?? "Workspace details unavailable"}
        </div>
        <SplitTileAction treatment="split" label="Mint API Key" icon="+" disabled />
      </header>
      <Metrics snapshot={snapshot} />
      <div className={styles.panels} data-empty={snapshot?.keys.length === 0}>
        <Inventory snapshot={snapshot} />
        <Quota snapshot={snapshot} />
        <Volume snapshot={snapshot} />
        <QuickConnect snapshot={snapshot} />
      </div>
    </>
  );
}

function QuickConnect({ snapshot }: OverviewProps) {
  const compact = useMediaQuery("(max-width: 74.99rem)");
  const snippets = snapshot?.connect;
  const hint = snapshot?.keys.length
    ? compact
      ? "CLI · MCP"
      : "CLI · Remote MCP"
    : "Ready once minted";
  return (
    <section className={styles.connect}>
      <div className={styles.title}>
        <h2>Quick Connect</h2>
        {snippets && hint}
      </div>
      {snippets ? (
        <>
          <CodePanel
            label="SDR CLI"
            code={snippets.command}
            highlight="${SDR_API_KEY}"
            dense={compact}
          />
          <CodePanel
            label="Remote MCP"
            format="configuration"
            highlight="${SDR_API_KEY}"
            dense={compact}
            code={compact ? snippets.compactConfiguration : snippets.configuration}
          />
        </>
      ) : (
        <p className={styles.unavailable}>CLI and Remote MCP setup instructions are unavailable.</p>
      )}
    </section>
  );
}
