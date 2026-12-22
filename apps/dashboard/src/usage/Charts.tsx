import {
  BarPlot,
  ChartLegend,
  QuotaDial,
  SeriesFilter,
  useMediaQuery,
} from "@staleco/sdr-components";
import { useState } from "react";
import styles from "./Usage.module.css";
import {
  type Report,
  type Surface,
  type UsageSnapshot,
  type WindowProps,
  formatNumber,
  percentage,
  series,
} from "./model";

const options = [
  { label: "All", value: "All" },
  ...series.map(({ label, tone }) => ({ label, value: label, tone })),
] as const;
const durations = { "24H": "24-hour", "7D": "7-day", "30D": "30-day" };

type VolumeProps = WindowProps & { firstKey?: boolean };

function VolumePlot({
  data,
  range,
  surface,
  firstKey,
}: VolumeProps & { surface: Surface | "All" }) {
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  if (!data) return <p className={styles.notice}>Request history is unavailable.</p>;
  const points = data.points;
  const shown = series.filter(({ label }) => surface === "All" || label === surface);
  const intervals = mobile || points.length < 10 ? 2 : 3;
  const ticks = points.filter(
    (_, i) => i % Math.ceil(points.length / intervals) === 0 || i === points.length - 1,
  );
  const quiet = firstKey
    ? "Traffic appears after your first authenticated request."
    : "No traffic in this window.";
  const empty = data.count ? `No ${surface} requests in this window.` : quiet;
  return (
    <BarPlot
      indexed
      label={`Request volume · ${surface} · ${range}`}
      series={shown}
      points={data.count ? points : []}
      tickLabels={ticks.map((point) => point.label)}
      maximum={data.maximum}
      empty={empty}
    />
  );
}

export function RequestVolume({ data, range, firstKey }: VolumeProps) {
  const [surface, setSurface] = useState<Surface | "All">("All");
  const buckets = range === "24H" ? "Hourly buckets" : "Daily buckets";
  return (
    <section className={styles.volume}>
      <div className={styles.heading}>
        <div>
          <h2>Request Volume</h2>
          {data && (
            <small>
              {durations[range]} window · {data.count ? buckets : "No traffic"}
            </small>
          )}
        </div>
        <SeriesFilter
          label="Request surface"
          options={options}
          value={surface}
          onChange={setSurface}
          disabled={!data}
        />
      </div>
      <VolumePlot data={data} range={range} surface={surface} firstKey={firstKey} />
    </section>
  );
}

function SurfaceLegend({ data, range }: { data: Report; range: WindowProps["range"] }) {
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  const items = series.map(({ label, name, tone }) => {
    const requests = data.surfaces[label];
    const percent = percentage(requests, data.count);
    const value = `${formatNumber(requests)}${mobile ? "" : " req"} · ${percent}%`;
    return { label: name, tone, value, percent };
  });
  return <ChartLegend stacked label={`Requests by surface · ${range}`} items={items} />;
}

export function SurfaceQuota({
  data,
  range,
  quota,
}: WindowProps & { quota?: UsageSnapshot["quota"] }) {
  return (
    <section className={styles.quota}>
      <div className={styles.heading}>
        <h2>Surface &amp; Quota</h2>
        <span>
          {range.toLowerCase()} share · Today
          {quota && (
            <span className={styles.tablet}>
              {" "}
              · {percentage(quota.used, quota.limit)}% of daily limit
            </span>
          )}
        </span>
      </div>
      {quota && data ? (
        <div className={styles.breakdown}>
          <QuotaDial
            label="Daily quota used"
            value={quota.used}
            max={quota.limit}
            breakdown={{
              mint: quota.surfaces.CLI,
              pink: quota.surfaces.MCP,
              gold: quota.surfaces.HTTP,
            }}
          />
          <SurfaceLegend data={data} range={range} />
        </div>
      ) : (
        <p className={styles.notice}>Quota and request breakdown are unavailable.</p>
      )}
    </section>
  );
}
