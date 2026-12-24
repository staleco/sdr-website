import {
  type Invitation,
  type WaitlistChange,
  type WaitlistSearch,
  isSearch,
} from "@staleco/sdr-api-client/waitlist";
import { Button, Card, Segments, SplitTileAction, TextField } from "@staleco/sdr-components";
import { useEffect, useRef, useState } from "react";
import layout from "../routes/index.module.css";
import styles from "./Waitlist.module.css";

export const invitationLabels: Record<Invitation, string> = {
  none: "No invitation",
  queued: "Queued",
  sending: "Sending",
  sent: "Sent",
  failed: "Failed",
  accepted: "Accepted",
  legacy: "Previously invited",
};

interface Actions {
  pending?: WaitlistChange["action"];
  change: (input: WaitlistChange, onSuccess: () => void) => void;
  errorId?: string;
  onValidityChange: (invalid: boolean) => void;
}

type Message = "add" | "invite";

function MessageOptions({
  action,
  setAction,
  busy,
}: { action: Message; setAction: (value: Message) => void; busy: boolean }) {
  return (
    <div className={styles.options}>
      <Segments<Message>
        label="Message type"
        disabled={busy}
        options={[
          { value: "add", label: "Add address" },
          { value: "invite", label: "Invite to waitlist" },
        ]}
        value={action}
        onChange={setAction}
      />
      <p className={layout.scope}>
        <span className={styles.longHint}>
          Recipients join only after confirming their email. Links expire in 24 hours.
        </span>
        <span className={styles.shortHint}>Recipients have 24 hours to confirm.</span>
      </p>
    </div>
  );
}

function Recipient({
  value,
  onChange,
  pending,
  errorId,
  onValidityChange,
}: Omit<Actions, "change"> & { value: string; onChange: (value: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (errorId) input.current?.focus();
  }, [errorId]);
  return (
    <TextField
      ref={input}
      label="Email address"
      type="email"
      placeholder="name@example.test"
      pattern=".+@.+\..+"
      autoComplete="off"
      spellCheck={false}
      required
      disabled={pending !== undefined}
      value={value}
      maxLength={254}
      aria-invalid={errorId ? true : undefined}
      aria-describedby={errorId}
      onInvalid={(event) => {
        event.preventDefault();
        if (errorId) event.currentTarget.focus();
        else onValidityChange(true);
      }}
      onChange={(event) => {
        if (errorId) onValidityChange(false);
        onChange(event.target.value);
      }}
    />
  );
}

export function AddAddress({ pending, change, ...validation }: Actions) {
  const [email, setEmail] = useState("");
  const [action, setAction] = useState<Message>("add");
  const busy = pending !== undefined;
  const label = action === "add" ? "Send verification" : "Send invitation";
  return (
    <Card className={styles.card}>
      <form
        aria-label="Send email"
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          change({ action, email: email.trim() }, () => setEmail(""));
        }}
      >
        <MessageOptions action={action} setAction={setAction} busy={busy} />
        <div className={styles.compose}>
          <Recipient value={email} onChange={setEmail} pending={pending} {...validation} />
          <SplitTileAction
            type="submit"
            treatment="split"
            className={styles.send}
            disabled={busy}
            label={pending === action ? "Sending…" : label}
          />
        </div>
      </form>
    </Card>
  );
}

interface FiltersProps {
  filter: WaitlistSearch;
  apply: (next: WaitlistSearch) => void;
  busy: boolean;
}

function InvitationFilter({ filter, busy, apply }: FiltersProps) {
  return (
    <label className={styles.select}>
      Invitation status
      <select
        value={filter.invitation}
        disabled={busy}
        onChange={(event) => {
          const invitation = event.target.value;
          if (invitation === "all" || Object.hasOwn(invitationLabels, invitation)) {
            apply({ ...filter, invitation: invitation as WaitlistSearch["invitation"], after: 0 });
          }
        }}
      >
        <option value="all">Any status</option>
        {Object.entries(invitationLabels).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Search({ filter, apply, busy }: FiltersProps) {
  const [search, setSearch] = useState(filter.search);
  const [invalid, setInvalid] = useState(false);
  return (
    <form
      className={styles.search}
      aria-label="Search addresses"
      onSubmit={(event) => {
        event.preventDefault();
        const next = { ...filter, search: search.trim(), after: 0 };
        if (isSearch(next)) apply(next);
        else setInvalid(true);
      }}
    >
      <TextField
        label="Search by email"
        type="search"
        placeholder="Email or part of an address"
        value={search}
        disabled={busy}
        autoComplete="off"
        spellCheck={false}
        maxLength={254}
        error={invalid ? "Check the email search for spaces or unsupported characters." : undefined}
        onChange={(event) => {
          setSearch(event.target.value);
          setInvalid(false);
        }}
      />
      <Button type="submit" variant="outline" disabled={busy}>
        Search
      </Button>
    </form>
  );
}

export function Filters({ filter, apply, busy }: FiltersProps) {
  return (
    <>
      <div className={styles.directoryHeading}>
        <h2 className={layout.serviceTitle}>Addresses</h2>
        <Segments<WaitlistSearch["status"]>
          label="Membership"
          disabled={busy}
          options={[
            { value: "all", label: "All" },
            { value: "pending", label: "Pending" },
            { value: "confirmed", label: "Confirmed" },
          ]}
          value={filter.status}
          onChange={(status) => apply({ ...filter, status, after: 0 })}
        />
      </div>
      <div className={styles.filters}>
        <Search filter={filter} apply={apply} busy={busy} />
        <InvitationFilter filter={filter} apply={apply} busy={busy} />
      </div>
    </>
  );
}
