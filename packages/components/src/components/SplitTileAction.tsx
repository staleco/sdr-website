import type { ReactNode } from "react";
import styles from "./SplitTileAction.module.css";

interface BaseProps {
  readonly label: string;
  readonly className?: string;
  readonly onClick?: () => void;
}

type LinkContent = Pick<BaseProps, "onClick"> & { className: string; children: ReactNode };

export type SplitTileActionProps = BaseProps &
  (
    | { href: string; type?: never; renderLink?: never }
    | { type?: "button" | "submit"; href?: never; renderLink?: never }
    | { renderLink: (props: LinkContent) => ReactNode; href?: never; type?: never }
  );

export function SplitTileAction(props: SplitTileActionProps) {
  const { label, className, onClick } = props;
  const classes = [styles.action, className].filter(Boolean).join(" ");
  const content = (
    <>
      <span className={styles.tile} aria-hidden="true">
        →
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
    <button type={props.type ?? "button"} onClick={onClick} className={classes}>
      {content}
    </button>
  );
}
