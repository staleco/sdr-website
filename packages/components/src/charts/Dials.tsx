import styles from "./Charts.module.css";

export type ChartTone = "mint" | "pink" | "gold" | "danger" | "neutral";
export type AccountStatus = "waitlisted" | "inactive" | "suspended";

interface Arc {
  tone: ChartTone;
  value: number;
}

function Gauge({
  arcs,
  calibrated,
  status,
}: { arcs: readonly Arc[]; calibrated: boolean; status?: boolean }) {
  const ticks = status ? 4 : 24;
  let offset = 0;
  return (
    <svg
      aria-hidden="true"
      viewBox={status ? "-121 -121 242 242" : "-142 -136 284 272"}
      fill="none"
      className={styles.gauge}
    >
      <circle r={120} stroke="currentColor" />
      {calibrated && <circle r={77} stroke="currentColor" />}
      {Array.from({ length: ticks }, (_, i) => (360 * i) / ticks).map((angle) => (
        <path
          key={angle}
          d={angle % 90 === 0 ? "M0 -120V-110" : "M0 -120V-114"}
          stroke={calibrated && angle % 90 === 0 ? "var(--sdr-ink-primary)" : "currentColor"}
          transform={`rotate(${angle})`}
        />
      ))}
      <g strokeWidth={status ? 12 : 10} transform="rotate(-90)">
        <circle r={93} stroke="var(--sdr-bg-track)" />
        {arcs.map((arc) => {
          const start = offset;
          offset += arc.value;
          return (
            <circle
              key={arc.tone}
              r={93}
              pathLength={100}
              stroke="var(--series)"
              data-tone={arc.tone}
              strokeDasharray={`${arc.value} 100`}
              strokeDashoffset={-start}
            />
          );
        })}
      </g>
      {!status && (
        <g textAnchor="middle" dominantBaseline="middle" fill="var(--sdr-ink-secondary)">
          <text y={-129}>0</text>
          <text x={132}>25</text>
          <text y={129}>50</text>
          <text x={-132}>75</text>
        </g>
      )}
    </svg>
  );
}

export interface QuotaDialProps {
  label: string;
  value: number;
  max: number;
  compact?: boolean;
  /** Relative breakdown of the used portion. */
  breakdown?: Partial<Record<"mint" | "pink" | "gold", number>>;
}

const tones = ["mint", "pink", "gold"] as const;
function positive(n = 0) {
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

export function QuotaDial({ label, value, max, compact, breakdown = {} }: QuotaDialProps) {
  const used = positive(value);
  const limit = positive(max);
  const percent = limit ? (used / limit) * 100 : 0;
  const sum = tones.reduce((total, tone) => total + positive(breakdown[tone]), 0);
  const arcs = tones.map((tone) => ({
    tone,
    value:
      Math.min(100, percent) * (sum ? positive(breakdown[tone]) / sum : Number(tone === "mint")),
  }));
  const detail = `${used.toLocaleString("en-US")} / ${limit.toLocaleString("en-US")}`;
  return (
    <div
      className={styles.dial}
      data-compact={compact}
      role="img"
      aria-label={`${label}: ${detail} (${Math.round(percent)}%)`}
    >
      <Gauge calibrated={!compact} arcs={arcs} />
      <div className={styles.reading}>
        {Math.round(percent)}%<small>{detail}</small>
      </div>
    </div>
  );
}

const statusArcs: Record<AccountStatus, Arc & { text: string }> = {
  waitlisted: { tone: "gold", value: 35, text: "Queue" },
  inactive: { tone: "neutral", value: 21, text: "Paused" },
  suspended: { tone: "danger", value: 100, text: "Hold" },
};

export function StatusDial({ status }: { status: AccountStatus }) {
  const arc = statusArcs[status];
  return (
    <div className={styles.status} role="img" aria-label={status}>
      <Gauge arcs={[arc]} calibrated={false} status />
      <span data-tone={arc.tone}>{arc.text}</span>
    </div>
  );
}
