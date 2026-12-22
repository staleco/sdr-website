import { type ComponentProps, type ReactNode, useEffect, useId, useState } from "react";
import { Icon } from "../brand/Icon";
import styles from "./Fields.module.css";

export interface FieldGroupProps {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  disabled?: boolean;
}

export function FieldGroup({ label, hint, children, disabled }: FieldGroupProps) {
  const description = useId();
  return (
    <fieldset
      className={styles.group}
      disabled={disabled}
      aria-describedby={hint ? description : undefined}
    >
      <legend>{label}</legend>
      {children}
      {hint && <small id={description}>{hint}</small>}
    </fieldset>
  );
}

export interface TextFieldProps extends Omit<ComponentProps<"input">, "type" | "children"> {
  label: string;
  error?: string;
  hint?: string;
  compact?: boolean;
  type?: "text" | "search" | "email" | "tel" | "url";
}
export type PasswordFieldProps = Omit<TextFieldProps, "type">;

function Field({
  label,
  id,
  error,
  hint,
  compact,
  disabled,
  type = "text",
  "aria-describedby": describedBy,
  ...input
}: PasswordFieldProps & { type?: TextFieldProps["type"] | "password" }) {
  const generated = useId();
  const control = id ?? generated;
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (disabled) setVisible(false);
  }, [disabled]);
  const revealed = visible && !disabled;
  const description = [describedBy, (error || hint) && `${control}-message`]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={styles.field} data-compact={compact} data-disabled={disabled}>
      <label htmlFor={control}>{label}</label>
      <div className={styles.control}>
        <input
          {...input}
          id={control}
          type={revealed ? "text" : type}
          disabled={disabled}
          aria-invalid={error ? true : input["aria-invalid"]}
          aria-describedby={description || undefined}
        />
        {type === "password" && (
          <button
            type="button"
            disabled={disabled}
            aria-controls={control}
            aria-label={revealed ? "Hide password" : "Show password"}
            onClick={() => setVisible(!visible)}
          >
            <Icon name={revealed ? "eye-off" : "eye"} size={20} />
          </button>
        )}
      </div>
      {(error || hint) && (
        <small id={`${control}-message`} role={error ? "alert" : undefined}>
          {error || hint}
        </small>
      )}
    </div>
  );
}

export function TextField(props: TextFieldProps) {
  return <Field {...props} />;
}

export function PasswordField(props: PasswordFieldProps) {
  return <Field {...props} type="password" />;
}

export interface CheckboxProps extends Omit<ComponentProps<"input">, "type" | "children"> {
  label: string;
}
export function Checkbox({ label, ...input }: CheckboxProps) {
  return (
    <label className={styles.checkbox}>
      <input {...input} type="checkbox" />
      {label}
    </label>
  );
}

export function PermissionOption({
  label,
  description,
  paper,
  ...props
}: CheckboxProps & { description: string; paper?: boolean }) {
  return (
    <label className={styles.option} data-paper={paper}>
      <input {...props} type="checkbox" />
      <span>
        {label}
        <small>{description}</small>
      </span>
    </label>
  );
}
