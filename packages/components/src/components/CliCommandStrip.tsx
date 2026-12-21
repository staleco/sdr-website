import { CopyButton } from "../code/CopyButton";
import styles from "./CliCommandStrip.module.css";

export interface CliCommandStripProps {
  readonly command: string;
  readonly copyLabel?: string;
}

export function CliCommandStrip({ command, copyLabel = "Copy CLI command" }: CliCommandStripProps) {
  return (
    <div className={styles.cliStrip}>
      <code className={styles.cliCode}>
        <span className={styles.cliPrompt}>$</span> {command}
      </code>
      <CopyButton text={command} label={copyLabel} compact />
    </div>
  );
}
