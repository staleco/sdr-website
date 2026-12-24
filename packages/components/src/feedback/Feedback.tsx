import type { ReactNode } from "react";
import { type AccountStatus, StatusDial } from "../charts/Dials";
import styles from "./Feedback.module.css";

export function Divider({ children }: { children?: ReactNode }) {
  return <div className={styles.divider}>{children}</div>;
}

export interface InlineAlertProps {
  tone?: "info" | "error" | "success" | "warning";
  children: ReactNode;
  heading?: string;
}

export function InlineAlert({ tone = "info", children, heading }: InlineAlertProps) {
  return (
    <div className={styles.alert} data-tone={tone} role={tone === "error" ? "alert" : "status"}>
      {heading && <strong>{heading}</strong>}
      {children}
    </div>
  );
}

export function Warning(props: Omit<InlineAlertProps, "tone">) {
  return <InlineAlert {...props} tone="warning" />;
}

export interface EmptyStateProps {
  heading: string;
  children: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  inline?: boolean;
}

export function EmptyState({ heading, children, actions, footer, inline }: EmptyStateProps) {
  return (
    <section className={styles.empty} data-inline={inline}>
      <h2>{heading}</h2>
      <div>{children}</div>
      {actions && <div className={styles.actions}>{actions}</div>}
      {footer && <footer>{footer}</footer>}
    </section>
  );
}

export interface AccountStateProps extends Omit<EmptyStateProps, "inline"> {
  status: AccountStatus;
}

export function AccountAccess({ status, heading, children, actions, footer }: AccountStateProps) {
  return (
    <section className={styles.access} data-status={status}>
      <span>{status}</span>
      <h1>{heading}</h1>
      <div>{children}</div>
      {actions && <div className={styles.actions}>{actions}</div>}
      {footer && <footer>{footer}</footer>}
    </section>
  );
}

export function AccountSummary({
  status,
  heading,
  detail,
  children,
  footer,
}: Omit<AccountStateProps, "actions"> & { detail?: ReactNode }) {
  return (
    <section className={styles.summary}>
      <StatusDial status={status} />
      <h2>
        {heading}
        {detail}
      </h2>
      <div>{children}</div>
      {footer && <footer>{footer}</footer>}
    </section>
  );
}
