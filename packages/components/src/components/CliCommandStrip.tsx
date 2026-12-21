import { useEffect, useState } from "react";
import styles from "./CliCommandStrip.module.css";

export interface CliCommandStripProps {
  readonly command: string;
  readonly copyLabel?: string;
}

export function CliCommandStrip({ command, copyLabel = "Copy CLI command" }: CliCommandStripProps) {
  const [status, setStatus] = useState<"idle" | "copying" | "copied" | "error">("idle");

  useEffect(() => {
    if (status !== "copied" && status !== "error") {
      return;
    }
    const timer = window.setTimeout(() => setStatus("idle"), 1800);
    return () => window.clearTimeout(timer);
  }, [status]);

  const handleCopy = async () => {
    setStatus("copying");
    try {
      await navigator.clipboard.writeText(command);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  };

  return (
    <div className={styles.cliStrip}>
      <code className={styles.cliCode}>
        <span className={styles.cliPrompt}>$</span> {command}
      </code>
      <button
        type="button"
        onClick={() => void handleCopy()}
        className={styles.copyTile}
        aria-label={copyLabel}
        disabled={status === "copying"}
      >
        {status === "copied" ? "OK" : status === "error" ? "!" : "CP"}
      </button>
      <span className={styles.srOnly} aria-live="polite">
        {status === "copied" && "Copied CLI command to clipboard"}
        {status === "error" && "Could not copy the command. Select and copy it manually."}
      </span>
    </div>
  );
}
