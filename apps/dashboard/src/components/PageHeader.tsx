import { SplitTileAction } from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import styles from "./PageHeader.module.css";

export function MintLink({ first, fullWidth }: { first?: boolean; fullWidth?: boolean }) {
  return (
    <SplitTileAction
      label={first ? "Mint First Key" : "Mint API Key"}
      treatment="split"
      icon="+"
      fullWidth={fullWidth}
      renderLink={(props) => <Link to="/keys/new" {...props} />}
    />
  );
}

interface PageHeaderProps {
  title: string;
  description: string;
  actions?: ReactNode;
  compact?: boolean;
  stackActions?: boolean;
}

export function PageHeader({
  title,
  description,
  actions,
  compact,
  stackActions,
}: PageHeaderProps) {
  return (
    <header className={styles.heading} data-compact={compact} data-stack={stackActions}>
      <div>
        <h1>{title}</h1>
        {description}
      </div>
      <div className={styles.actions}>{actions ?? <MintLink />}</div>
    </header>
  );
}
