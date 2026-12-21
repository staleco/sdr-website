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
}

export function CodePanel({ label, code, format = "command", dense, bordered }: CodePanelProps) {
  return (
    <div className={styles.plate} data-dense={dense} data-bordered={bordered}>
      <div className={styles.header}>
        {label}
        <CopyButton text={code} />
      </div>
      <pre>
        {format === "command" && <span aria-hidden="true">$ </span>}
        <code>{code}</code>
      </pre>
    </div>
  );
}

export interface SecretRevealProps {
  secret: string;
  label?: string;
  treatment?: "inset" | "rule";
  onDismiss: () => void;
}

export function SecretReveal({
  secret,
  label = "Raw API secret",
  treatment = "rule",
  onDismiss,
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
      <Warning heading="Save this key now">The full key will not be shown again.</Warning>
      <Button variant="outline" className={styles.dismiss} onClick={onDismiss}>
        I have saved this key — Done
      </Button>
    </div>
  );
}
