import { MetricCard, useMediaQuery } from "@staleco/sdr-components";
import styles from "./Overview.module.css";
import { type OverviewProps, type OverviewSnapshot, formatNumber } from "./snapshot";

function keyDetail({ keys, keyLimit }: OverviewSnapshot, mobile: boolean) {
  const warnings = keys.filter((key) => key.expiring);
  const first = warnings[0];
  if (!first) return `Up to ${keyLimit} keys${mobile ? "" : " per account"}`;
  return (
    <span className={styles.warning}>
      {warnings.length} {mobile ? "exp." : "expiring in"} {first.expires.replace(/ left$/, "")}
    </span>
  );
}

function usageDetails(snapshot: OverviewSnapshot, mobile: boolean) {
  const { successRate, latency } = snapshot;
  const noRequests = mobile ? "No requests yet" : "No requests recorded yet";
  const waiting = mobile ? "Awaiting traffic" : "Awaiting first request";
  const success =
    successRate === null ? (
      noRequests
    ) : (
      <span className={styles.success}>
        {successRate}% {mobile ? "ok" : "success"}
      </span>
    );
  const timing = latency ? `p95 ${latency.p95}ms${mobile ? "" : " · Global edge"}` : waiting;
  return { success, timing };
}

function Capacity({ snapshot, mobile }: OverviewProps & { mobile: boolean }) {
  const quota = snapshot?.quota;
  const limit =
    quota &&
    (mobile && quota.limit >= 1000 && quota.limit % 1000 === 0
      ? `${quota.limit / 1000}k`
      : formatNumber(quota.limit));
  return (
    <>
      <MetricCard
        treatment="ledger"
        label="Daily Quota"
        value={quota ? formatNumber(quota.used) : "—"}
        unit={quota && `/ ${limit}`}
        meter={quota && { value: quota.used, max: quota.limit }}
        detail={
          quota
            ? `Resets ${mobile ? quota.reset.replace(/^(in|daily at) /, "") : quota.reset}`
            : "Unavailable"
        }
      />
      <MetricCard
        treatment="ledger"
        label="Active Keys"
        value={snapshot?.keys.length ?? "—"}
        unit={snapshot && `/ ${snapshot.keyLimit}`}
        meter={
          snapshot
            ? {
                value: snapshot.keys.length,
                max: snapshot.keyLimit,
                slots: true,
                warning: snapshot.keys.some((key) => key.expiring),
              }
            : undefined
        }
        detail={snapshot ? keyDetail(snapshot, mobile) : "Unavailable"}
      />
    </>
  );
}

export function Metrics({ snapshot }: OverviewProps) {
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  const usage = snapshot && usageDetails(snapshot, mobile);
  return (
    <section aria-label="Workspace metrics" className={styles.metrics}>
      <Capacity snapshot={snapshot} mobile={mobile} />
      <MetricCard
        treatment="ledger"
        label={mobile ? "30d Requests" : "30-Day Requests"}
        value={snapshot ? formatNumber(snapshot.requests) : "—"}
        detail={usage?.success ?? "Unavailable"}
      />
      <MetricCard
        treatment="ledger"
        label={mobile ? "Latency" : "Median Latency"}
        end
        value={snapshot?.latency ? `${snapshot.latency.median}ms` : "—"}
        detail={usage?.timing ?? "Unavailable"}
      />
    </section>
  );
}
