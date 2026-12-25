import { CodePanel, useMediaQuery } from "@staleco/sdr-components";
import { PageHeader } from "../components/PageHeader";
import type { Range } from "../usage/model";
import { Inventory } from "./Inventory";
import { Metrics } from "./Metrics";
import styles from "./Overview.module.css";
import { Quota, Volume } from "./Usage";
import type { OverviewProps } from "./snapshot";

export function Overview({
  snapshot,
  range,
  onRangeChange,
}: OverviewProps & { range?: Range; onRangeChange?: (range: Range) => void }) {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description={snapshot?.workspace ?? "Workspace details unavailable"}
      />
      <Metrics snapshot={snapshot} />
      <div className={styles.panels} data-empty={snapshot?.keys.length === 0}>
        <Inventory snapshot={snapshot} />
        <Quota snapshot={snapshot} />
        <Volume snapshot={snapshot} range={range} onRangeChange={onRangeChange} />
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
    <section className={styles.connect} id="connect" tabIndex={-1}>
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
