import type { ReactNode } from "react";
import { Button } from "../components/Button";
import { Warning } from "../feedback/Feedback";
import styles from "./Code.module.css";
import { CopyButton } from "./CopyButton";

export interface CodePanelProps {
  label: string;
  code: string;
  format?: "command" | "configuration";
  dense?: boolean;
  bordered?: boolean;
  highlight?: string;
  onCopy?: () => void;
}

export function CodePanel({
  label,
  code,
  format = "command",
  dense,
  bordered,
  highlight,
  onCopy,
}: CodePanelProps) {
  const index = highlight ? code.indexOf(highlight) : -1;
  return (
    <div className={styles.plate} data-dense={dense} data-bordered={bordered} data-format={format}>
      <div className={styles.header}>
        {label}
        <CopyButton text={code} onCopy={onCopy} />
      </div>
      <pre>
        {format === "command" && <span aria-hidden="true">$ </span>}
        <code>
          {highlight && index >= 0 ? (
            <>
              {code.slice(0, index)}
              <mark>{highlight}</mark>
              {code.slice(index + highlight.length)}
            </>
          ) : (
            code
          )}
        </code>
      </pre>
    </div>
  );
}

export interface SecretRevealProps {
  secret: string;
  label?: string;
  treatment?: "inset" | "rule";
  onDismiss: () => void;
  warning?: ReactNode;
  children?: ReactNode;
  dismissHint?: string;
}

export function SecretReveal({
  secret,
  label = "Raw API secret",
  treatment = "rule",
  onDismiss,
  warning,
  children,
  dismissHint,
}: SecretRevealProps) {
  return (
    <div className={styles.reveal}>
      <div className={styles.plate} data-treatment={treatment}>
        <div className={styles.header}>
          {label}
          <CopyButton text={secret} label="Copy secret" />
        </div>
        <code>{secret}</code>
      </div>
      <Warning
        heading={warning ? "Save this key now — it will not be shown again." : "Save this key now"}
      >
        {warning ?? "The full key will not be shown again."}
      </Warning>
      {children}
      <div className={styles.dismiss} data-hint={!!dismissHint}>
        <Button variant="outline" onClick={onDismiss}>
          I have saved this key — Done
        </Button>
        {dismissHint && <span>{dismissHint}</span>}
      </div>
    </div>
  );
}
