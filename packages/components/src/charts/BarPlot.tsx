import { Badge } from "../display/Display";
import styles from "./Charts.module.css";
import type { ChartTone } from "./Dials";

export interface Series {
  label: string;
  tone: ChartTone;
}

export interface BarPoint {
  label: string;
  values: Readonly<Record<string, number>>;
}

export interface BarPlotProps {
  label: string;
  series: readonly Series[];
  points: readonly BarPoint[];
  maximum?: number;
  empty?: string;
  indexed?: boolean;
}

function stack(point: BarPoint, series: readonly Series[]) {
  const parts = series.map(({ label, tone }) => {
    const raw = point.values[label] ?? 0;
    return { label, tone, value: Number.isFinite(raw) ? Math.max(0, raw) : 0 };
  });
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  return { label: point.label, total, parts };
}

function axisLabel(value: number) {
  return value >= 1000 && value % 1000 === 0 ? `${value / 1000}k` : value;
}

export function BarPlot({
  label,
  points,
  series,
  maximum,
  empty = "No activity",
  indexed,
}: BarPlotProps) {
  const bars = points.map((point) => stack(point, series));
  const peak = bars.reduce<(typeof bars)[number] | undefined>(
    (best, bar) => (bar.total > (best?.total ?? 0) ? bar : best),
    undefined,
  );
  const scale = Math.max(1, peak?.total ?? 0, maximum && Number.isFinite(maximum) ? maximum : 0);
  return (
    <figure className={styles.plot} aria-label={label} data-indexed={indexed}>
      <div className={styles.axis} aria-hidden="true">
        <span>{indexed ? axisLabel(scale) : scale}</span>
        <span>{indexed ? axisLabel(scale / 2) : scale / 2}</span>
        <span>0</span>
      </div>
      <div className={styles.graph}>
        {!peak && <span className={styles.empty}>{empty}</span>}
        {bars.map((bar) => {
          const description = `${bar.label}: ${bar.total}. ${bar.parts.map((p) => `${p.label}: ${p.value}`).join(", ")}`;
          return (
            <div
              className={styles.bar}
              key={bar.label}
              role="img"
              aria-label={description}
              title={description}
            >
              {bar.parts.map((p) => (
                <span
                  key={p.label}
                  data-tone={p.tone}
                  style={{ height: `${(p.value / scale) * 100}%` }}
                />
              ))}
              {bar === peak && (
                <Badge treatment="peak" size="dense">
                  Peak {bar.total}
                </Badge>
              )}
            </div>
          );
        })}
      </div>
      <figcaption>
        <span>{bars[0]?.label}</span>
        {bars.length > 1 && <span>{bars.at(-1)?.label}</span>}
      </figcaption>
    </figure>
  );
}

export function ChartLegend({
  items,
  stacked,
}: { items: readonly (Series & { value?: string })[]; stacked?: boolean }) {
  return (
    <ul className={styles.legend} data-stacked={stacked}>
      {items.map((item) => (
        <li key={item.label} data-tone={item.tone}>
          {item.label}
          <strong>{item.value ?? "—"}</strong>
        </li>
      ))}
    </ul>
  );
}
