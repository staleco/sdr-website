import { Card } from "@staleco/sdr-components";
import type { ReactNode } from "react";
import { AccountLayout } from "./AccountLayout";
import styles from "./StatusPanel.module.css";

interface StatusProps {
  title: string;
  children?: ReactNode;
  error?: boolean;
}

export function StatusPanel({ title, children, error }: StatusProps) {
  return (
    <AccountLayout page="account">
      <Card className={styles.status}>
        <h2>{error ? <span role="alert">{title}</span> : title}</h2>
        {children}
      </Card>
    </AccountLayout>
  );
}
