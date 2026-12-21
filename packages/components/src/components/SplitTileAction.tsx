import type { ReactNode } from "react";
import styles from "./SplitTileAction.module.css";

interface BaseProps {
  readonly label: string;
  readonly icon?: string;
  readonly treatment?: "inset" | "split";
  readonly density?: "regular" | "dense" | "wide";
  readonly fullWidth?: boolean;
  readonly className?: string;
  readonly onClick?: () => void;
}

type LinkContent = Pick<BaseProps, "onClick"> & { className: string; children: ReactNode };

export type SplitTileActionProps = BaseProps &
  (
    | { href: string; type?: never; renderLink?: never }
    | { type?: "button" | "submit"; disabled?: boolean; href?: never; renderLink?: never }
    | { renderLink: (props: LinkContent) => ReactNode; href?: never; type?: never }
  );

export function SplitTileAction(props: SplitTileActionProps) {
  const { label, className, onClick } = props;
  const classes = [
    styles.action,
    props.treatment === "split" && styles.split,
    props.density === "dense" && styles.dense,
    props.density === "wide" && styles.wide,
    props.fullWidth && styles.full,
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const content = (
    <>
      <span className={styles.tile} aria-hidden="true">
        {props.icon ?? "→"}
      </span>
      <span>{label}</span>
    </>
  );

  if (props.renderLink) {
    return props.renderLink({ className: classes, children: content, onClick });
  }

  if (props.href !== undefined) {
    return (
      <a href={props.href} onClick={onClick} className={classes}>
        {content}
      </a>
    );
  }

  return (
    <button
      type={props.type ?? "button"}
      disabled={props.disabled}
      onClick={onClick}
      className={classes}
    >
      {content}
    </button>
  );
}
