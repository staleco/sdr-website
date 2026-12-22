import { InlineAlert, MetricCard, useMediaQuery } from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { PageHeader } from "../components/PageHeader";
import { FilteredKeys } from "./FilteredKeys";
import styles from "./KeyInventory.module.css";
import { type KeySnapshot, summarize } from "./model";

export interface InventoryProps {
  snapshot: KeySnapshot | null;
  onRevoke?: (id: string) => Promise<void>;
}

interface MetricsProps {
  snapshot: KeySnapshot | null;
  mobile: boolean;
}

function ActiveKeys({
  snapshot,
  mobile,
  counts,
}: MetricsProps & { counts: ReturnType<typeof summarize> | null }) {
  const slots = counts?.available;
  return (
    <MetricCard
      treatment="ledger"
      label={mobile ? "Active" : "Active Keys"}
      value={counts?.active ?? "—"}
      unit={snapshot && `/ ${snapshot.limit}`}
      meter={
        snapshot && counts && snapshot.limit > 0
          ? {
              value: counts.active,
              max: snapshot.limit,
              slots: true,
              warning: counts.expiring.length > 0,
            }
          : undefined
      }
      detail={
        counts
          ? `${slots} ${mobile ? "open" : `slot${slots === 1 ? "" : "s"} available`}`
          : "Unavailable"
      }
    />
  );
}

function KeyMetrics({ snapshot, mobile }: MetricsProps) {
  const counts = snapshot && summarize(snapshot);
  const first = counts?.expiring[0];
  const remaining = first?.expires.replace(/ left$/, "");
  return (
    <section className={styles.metrics} aria-label="Key metrics">
      <ActiveKeys snapshot={snapshot} mobile={mobile} counts={counts} />
      <MetricCard
        treatment="ledger"
        label={mobile ? "Expiring" : "Expiring Soon"}
        value={counts?.expiring.length ?? "—"}
        detail={
          first && (
            <span className={styles.warning}>
              {mobile ? first.expires : `${first.name} · ${remaining}`}
            </span>
          )
        }
      />
      <MetricCard
        treatment="ledger"
        label={mobile ? "Revoked / Exp." : "Revoked / Expired"}
        value={counts?.ended ?? "—"}
        detail={counts && (mobile ? "History" : "Retained in audit history")}
      />
      <MetricCard
        end
        treatment="ledger"
        label={mobile ? "Default Exp" : "Default Expiry"}
        value={snapshot?.defaultExpiry ?? "—"}
        detail={
          snapshot &&
          (mobile ? "Mandatory" : snapshot.expirations.map((option) => option.value).join(" · "))
        }
      />
    </section>
  );
}

function description(mobile: boolean, tablet: boolean) {
  if (mobile) return "Scoped keys for CLI, HTTP API, and Remote MCP.";
  if (tablet) return "Scoped credentials for CLI, HTTP API, and Remote MCP.";
  return "Manage scoped credentials for the SDR CLI, HTTP API, and Remote MCP.";
}

export function KeyInventory({ snapshot, onRevoke }: InventoryProps) {
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  const compact = useMediaQuery("(max-width: 74.99rem)");
  return (
    <div className={styles.page}>
      <PageHeader compact title="API Keys" description={description(mobile, compact)} />
      <KeyMetrics snapshot={snapshot} mobile={mobile} />
      {snapshot ? (
        <FilteredKeys snapshot={snapshot} onRevoke={onRevoke} />
      ) : (
        <div className={styles.notice}>
          <InlineAlert>Key inventory, creation and revocation are unavailable.</InlineAlert>
        </div>
      )}
      <footer className={styles.footer}>
        {snapshot?.securityNote ??
          "Save a new secret when it is shown. It can only be viewed once."}
        {!mobile && (
          <Link to="/" hash="connect">
            {compact ? "CLI · MCP" : "Quick Connect: CLI · Remote MCP"} ↗
          </Link>
        )}
      </footer>
    </div>
  );
}
