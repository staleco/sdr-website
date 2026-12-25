import { useEffect, useRef, useState } from "react";
import styles from "./Code.module.css";

export interface CopyButtonProps {
  text: string;
  label?: string;
  compact?: boolean;
  disabled?: boolean;
  onCopy?: () => void;
}

function useCopy(text: string, onCopy?: () => void) {
  const [status, setStatus] = useState<"idle" | "copying" | "copied" | "error">("idle");
  const current = useRef({ text });
  const copyCallback = useRef(onCopy);
  copyCallback.current = onCopy;
  useEffect(() => {
    current.current = { text };
    setStatus("idle");
  }, [text]);
  useEffect(() => {
    if (status !== "copied" && status !== "error") return;
    const timer = window.setTimeout(() => setStatus("idle"), 1800);
    return () => window.clearTimeout(timer);
  }, [status]);
  async function copy() {
    const source = current.current;
    setStatus("copying");
    try {
      await navigator.clipboard.writeText(source.text);
      if (source === current.current) {
        setStatus("copied");
        copyCallback.current?.();
      }
    } catch {
      if (source === current.current) setStatus("error");
    }
  }
  return { status, copy };
}

export function CopyButton({ text, label = "Copy", compact, disabled, onCopy }: CopyButtonProps) {
  const { status, copy } = useCopy(text, onCopy);
  const captions = { idle: label, copying: "Copying…", copied: "Copied", error: "Retry copy" };
  const short = { idle: "CP", copying: "…", copied: "OK", error: "!" };
  return (
    <>
      <button
        type="button"
        className={styles.copy}
        data-compact={compact}
        aria-label={label}
        disabled={disabled || status === "copying"}
        onClick={copy}
      >
        {compact ? short[status] : captions[status]}
      </button>
      <span className={styles.srOnly} aria-live="polite">
        {status === "copied" &&
          (compact ? "Copied CLI command to clipboard" : "Copied to clipboard")}
        {status === "error" && "Could not copy. Select and copy manually."}
      </span>
    </>
  );
}
