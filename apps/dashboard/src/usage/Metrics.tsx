import { MetricCard, useMediaQuery } from "@staleco/sdr-components";
import { DailyQuota } from "./DailyQuota";
import styles from "./Usage.module.css";
import {
  type Range,
  type Report,
  type UsageSnapshot,
  type WindowProps,
  formatNumber,
} from "./model";

const duration = { "24H": "24-Hour", "7D": "7-Day", "30D": "30-Day" };
const buckets = { "24H": 24, "7D": 7, "30D": 30 };

function volumeDetail(data: Report, range: Range, mobile: boolean) {
  const count = data.count;
  if (!count) return mobile ? "No requests" : "No requests in this window";
  const unit = range === "24H" ? "hour" : "day";
  const average = formatNumber(Math.round(count / buckets[range]));
  const peak = formatNumber(data.peak);
  return mobile ? `Peak ${peak} / ${unit}` : `${average} avg / ${unit} · Peak ${peak}`;
}

function successDetail(data: Report, mobile: boolean) {
  if (data.successRate === null) return data.count ? "Unavailable" : "Awaiting traffic";
  return (
    <span className={styles.success}>
      {formatNumber(data.rateLimited)} rate-limited
      {!mobile && ` · ${formatNumber(data.authErrors)} auth errors`}
    </span>
  );
}

function Requests({ range, data, mobile }: WindowProps & { mobile: boolean }) {
  const latency = data?.latency;
  const timing = latency
    ? `p95 ${latency.p95}ms${mobile ? "" : " · Global edge"}`
    : mobile
      ? "Global edge"
      : "Global edge telemetry";
  return (
    <>
      <MetricCard
        treatment="ledger"
        label={`${mobile ? range.toLowerCase() : duration[range]} Requests`}
        value={data ? formatNumber(data.count) : "—"}
        detail={data ? volumeDetail(data, range, mobile) : "Unavailable"}
      />
      <MetricCard
        treatment="ledger"
        label="Success Rate"
        value={data && data.successRate !== null ? `${data.successRate}%` : "—"}
        detail={data ? successDetail(data, mobile) : "Unavailable"}
      />
      <MetricCard
        treatment="ledger"
        end
        label={mobile ? "Latency" : "Median Latency"}
        value={latency ? `${latency.median}ms` : "—"}
        detail={data ? timing : "Unavailable"}
      />
    </>
  );
}

export function Metrics({ quota, ...report }: WindowProps & { quota?: UsageSnapshot["quota"] }) {
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  return (
    <section className={styles.metrics} aria-label="Usage metrics">
      <DailyQuota quota={quota} mobile={mobile} />
      <Requests {...report} mobile={mobile} />
    </section>
  );
}
