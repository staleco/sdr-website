import {
  InlineAlert,
  PermissionOption,
  Segments,
  SplitTileAction,
  TextField,
} from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import styles from "./CreateKey.module.css";
import { type KeyDraft, type KeySnapshot, summarize } from "./model";

interface FormProps {
  snapshot: KeySnapshot;
  pending: boolean;
  locked: boolean;
  failed: boolean;
  onSubmit: (draft: KeyDraft) => void;
}

interface ScopeProps {
  options: KeySnapshot["scopes"];
  selected: string[];
  onChange: (scopes: string[]) => void;
  invalid: boolean;
}

function Scopes({ options, selected, onChange, invalid }: ScopeProps) {
  return (
    <fieldset className={styles.scopes} aria-invalid={invalid}>
      <legend>
        Scopes <span>{selected.length} selected</span>
      </legend>
      {options.map(({ value, description }) => (
        <PermissionOption
          key={value}
          paper
          label={value}
          description={description}
          value={value}
          checked={selected.includes(value)}
          onChange={(event) =>
            onChange(
              event.target.checked ? [...selected, value] : selected.filter((s) => s !== value),
            )
          }
        />
      ))}
      {invalid && <InlineAlert tone="error">Select at least one scope.</InlineAlert>}
    </fieldset>
  );
}

function Expiry({
  snapshot,
  value,
  onChange,
}: {
  snapshot: KeySnapshot;
  value: string;
  onChange: (value: string) => void;
}) {
  const selected = snapshot.expirations.find((option) => option.value === value);
  return (
    <div className={styles.expiry}>
      <div>
        Expiration{" "}
        <span>
          Default {snapshot.defaultExpiry} · {selected?.preview}
        </span>
      </div>
      <Segments
        label="Expiration"
        options={snapshot.expirations}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}

function FormAlerts({
  full,
  failed,
  validPolicy,
}: { full: boolean; failed: boolean; validPolicy: boolean }) {
  if (full)
    return (
      <InlineAlert>Key limit reached. Revoke an active key before minting another.</InlineAlert>
    );
  if (!validPolicy) {
    return (
      <InlineAlert tone="error">Key options changed. Reload before creating a key.</InlineAlert>
    );
  }
  if (failed) {
    return (
      <InlineAlert tone="error">
        Could not confirm creation. Check your inventory before trying again.
      </InlineAlert>
    );
  }
  return null;
}

function FormActions({
  pending,
  disabled,
  locked,
}: { pending: boolean; disabled: boolean; locked: boolean }) {
  return (
    <div className={styles.actions}>
      <SplitTileAction
        label={pending ? "Minting…" : "Mint API Key"}
        treatment="split"
        icon="+"
        type="submit"
        disabled={disabled}
      />
      <Link to="/keys">{locked || pending ? "Back to keys" : "Cancel"}</Link>
    </div>
  );
}

export function KeyForm({ snapshot, pending, locked, failed, onSubmit }: FormProps) {
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);
  const [expiration, setExpiration] = useState(snapshot.defaultExpiry);
  const [attempted, setAttempted] = useState(false);
  const full = !summarize(snapshot).available && !locked;
  const disabled = full || pending || locked;
  const validPolicy =
    snapshot.expirations.some((e) => e.value === expiration) &&
    scopes.every((scope) => snapshot.scopes.some((s) => s.value === scope));
  function submit(event: FormEvent) {
    event.preventDefault();
    setAttempted(true);
    if (disabled || !name.trim() || !scopes.length || !validPolicy) return;
    onSubmit({ name: name.trim(), scopes, expiration });
  }
  return (
    <form className={styles.form} onSubmit={submit}>
      <FormAlerts full={full} failed={failed} validPolicy={validPolicy} />
      <fieldset disabled={disabled} className={styles.fields} aria-label="Key configuration">
        <TextField
          label="Key Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
          aria-required="true"
          error={attempted && !name.trim() ? "Enter a key name." : undefined}
          hint="Descriptive label for the device, agent, or pipeline using this key."
        />
        <Scopes
          options={snapshot.scopes}
          selected={scopes}
          onChange={setScopes}
          invalid={attempted && !scopes.length}
        />
        <Expiry snapshot={snapshot} value={expiration} onChange={setExpiration} />
      </fieldset>
      <FormActions pending={pending} disabled={disabled || !validPolicy} locked={locked} />
    </form>
  );
}
