import type { ReactNode } from "react";
import { Card } from "../components/Card";
import { Pill } from "../components/Pill";
import styles from "./Display.module.css";

export interface BadgeProps {
  children: ReactNode;
  treatment?: "filled" | "outline" | "muted" | "filter" | "dot" | "peak";
  size?: "roomy" | "regular" | "small" | "dense";
}

export function Badge({ children, treatment = "filled", size = "regular" }: BadgeProps) {
  return (
    <Pill
      tone={treatment === "filled" ? "mint" : "outline"}
      className={styles.badge}
      data-treatment={treatment}
      data-size={size}
    >
      {children}
    </Pill>
  );
}

export interface CapacityBarProps {
  label: string;
  value: number;
  max: number;
  slots?: boolean;
  warning?: boolean;
  tone?: "mint" | "pink" | "gold" | "neutral" | "danger";
}

export function CapacityBar({ label, value, max, slots, warning, tone }: CapacityBarProps) {
  const limit = Number.isFinite(max) && max > 0 ? max : 1;
  const used = Number.isFinite(value) ? Math.max(0, Math.min(limit, value)) : 0;
  const segmented = slots && Number.isInteger(limit) && limit > 1 && limit <= 50;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={limit}
      aria-valuenow={used}
      data-tone={tone}
      className={styles.capacity}
    >
      {segmented ? (
        Array.from({ length: limit }, (_, i) => i + 1).map((slot) => (
          <span key={slot} data-used={slot <= used} data-warning={warning && slot === used} />
        ))
      ) : (
        <span
          data-used="true"
          data-warning={warning}
          style={{ width: `${(100 * used) / limit}%` }}
        />
      )}
    </div>
  );
}

export interface MetricCardProps {
  label: string;
  value: ReactNode;
  unit?: ReactNode;
  detail?: ReactNode;
  meter?: Omit<CapacityBarProps, "label">;
  treatment?: "regular" | "dense" | "inline" | "grid" | "muted" | "ledger";
  end?: boolean;
}

export function MetricCard({
  label,
  value,
  unit,
  detail,
  meter,
  treatment = "regular",
  end,
}: MetricCardProps) {
  return (
    <Card className={styles.metric} data-treatment={treatment} data-end={end}>
      <span>{label}</span>
      <div className={styles.value}>
        {value} <span>{unit}</span>
      </div>
      {meter && <CapacityBar {...meter} label={label} />}
      {detail != null && <small>{detail}</small>}
    </Card>
  );
}

export interface DataRowProps {
  label: ReactNode;
  description?: ReactNode;
  leading?: ReactNode;
  children?: ReactNode;
  layout?: "identity" | "preference" | "session" | "pair";
  strong?: boolean;
}

export function DataRow({
  label,
  description,
  leading,
  children,
  layout = "pair",
  strong,
}: DataRowProps) {
  return (
    <div className={styles.row} data-layout={layout} data-strong={strong}>
      {leading}
      <div className={styles.identity}>
        {label}
        {description != null && <small>{description}</small>}
      </div>
      <div className={styles.trailing}>{children}</div>
    </div>
  );
}
