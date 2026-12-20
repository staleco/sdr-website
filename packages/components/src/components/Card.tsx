import type { HTMLAttributes } from "react";
import styles from "./Card.module.css";

export type CardBevel = "none" | "mint" | "pink" | "gold";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  bevel?: CardBevel;
  elevated?: boolean;
}

export function Card({ bevel = "none", elevated = false, className, ...props }: CardProps) {
  const classes = [
    styles.card,
    elevated ? styles.elevated : undefined,
    bevel !== "none" ? styles[`bevel-${bevel}`] : undefined,
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return <div className={classes} data-bevel={bevel} {...props} />;
}
