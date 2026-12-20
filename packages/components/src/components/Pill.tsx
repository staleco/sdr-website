import type { HTMLAttributes } from "react";
import styles from "./Pill.module.css";

export type PillTone = "mint" | "pink" | "gold" | "neutral" | "outline";

export interface PillProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: PillTone;
}

export function Pill({ tone = "neutral", className, ...props }: PillProps) {
  const classes = [styles.pill, styles[tone], className].filter(Boolean).join(" ");
  return <span className={classes} data-tone={tone} {...props} />;
}
