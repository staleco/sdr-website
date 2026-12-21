import { type KeyboardEvent, useId, useRef } from "react";
import styles from "./Fields.module.css";

export interface VerificationCodeProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  name?: string;
}

const positions = [0, 1, 2, 3, 4, 5];

function useDigits(value: string, onChange: VerificationCodeProps["onChange"]) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const focus = (index: number) => inputs.current[Math.max(0, Math.min(index, 5))]?.focus();
  function edit(index: number, raw: string) {
    const numeric = raw.replace(/\D/g, "");
    const start = numeric.length >= 6 ? 0 : Math.min(index, value.length);
    const digits = numeric.slice(0, 6 - start);
    if (raw && !digits) return;
    onChange(value.slice(0, start) + digits + value.slice(start + Math.max(1, digits.length)));
    focus(start + digits.length);
  }
  function keyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      focus(index + (event.key === "ArrowLeft" ? -1 : 1));
    }
    if (event.key === "Backspace" && !value[index] && index > 0) {
      event.preventDefault();
      edit(Math.max(0, Math.min(index, value.length) - 1), "");
    }
    if (/^\d$/.test(event.key) && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      edit(index, event.key);
    }
  }
  return { inputs, edit, keyDown };
}

export function VerificationCode({
  label = "Verification code",
  value,
  onChange,
  error,
  disabled,
  name,
}: VerificationCodeProps) {
  const message = useId();
  const { inputs, edit, keyDown } = useDigits(value, onChange);
  return (
    <fieldset
      className={styles.group}
      disabled={disabled}
      aria-describedby={error ? message : undefined}
    >
      <legend>{label}</legend>
      {name && <input type="hidden" name={name} value={value} />}
      <div className={styles.digits}>
        {positions.map((i) => (
          <input
            key={i}
            ref={(node) => {
              inputs.current[i] = node;
            }}
            aria-label={`Digit ${i + 1} of 6`}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            value={value[i] ?? ""}
            aria-invalid={!!error}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => edit(i, event.target.value)}
            onPaste={(event) => {
              event.preventDefault();
              edit(i, event.clipboardData.getData("text"));
            }}
            onKeyDown={(event) => keyDown(event, i)}
          />
        ))}
      </div>
      {error && (
        <div id={message} role="alert">
          {error}
        </div>
      )}
    </fieldset>
  );
}
