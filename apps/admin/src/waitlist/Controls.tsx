import type { Invitation, WaitlistChange, WaitlistSearch } from "@staleco/sdr-api-client/waitlist";
import { Button, Card, Segments, TextField } from "@staleco/sdr-components";
import { useState } from "react";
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
  busy: boolean;
  change: (input: WaitlistChange, onSuccess: () => void) => void;
}

export function AddAddress({ busy, change }: Actions) {
  const [email, setEmail] = useState("");
  const [action, setAction] = useState<"add" | "invite">("add");
  return (
    <Card>
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          change({ action, email: email.trim() }, () => setEmail(""));
        }}
      >
        <Segments<"add" | "invite">
          label="Message type"
          disabled={busy}
          options={[
            { value: "add", label: "Add address" },
            { value: "invite", label: "Invite to waitlist" },
          ]}
          value={action}
          onChange={setAction}
        />
        <div className={styles.row}>
          <TextField
            label="Email address"
            type="email"
            autoComplete="off"
            spellCheck={false}
            required
            disabled={busy}
            value={email}
            maxLength={254}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" disabled={busy}>
            {action === "add" ? "Send verification" : "Send invitation"}
          </Button>
        </div>
        <p className={styles.hint}>
          Recipients join only after confirming their email. Links expire in 24 hours.
        </p>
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

export function Filters({ filter, apply, busy }: FiltersProps) {
  const [search, setSearch] = useState(filter.search);
  const update = (patch: Partial<WaitlistSearch>) => apply({ ...filter, ...patch, after: 0 });
  return (
    <div className={styles.stack}>
      <Segments<WaitlistSearch["status"]>
        label="Membership"
        disabled={busy}
        options={[
          { value: "all", label: "All" },
          { value: "pending", label: "Pending" },
          { value: "confirmed", label: "Confirmed" },
        ]}
        value={filter.status}
        onChange={(status) => update({ status })}
      />
      <form
        className={styles.row}
        onSubmit={(event) => {
          event.preventDefault();
          update({ search: search.trim() });
        }}
      >
        <TextField
          label="Search by email"
          type="search"
          value={search}
          disabled={busy}
          autoComplete="off"
          spellCheck={false}
          maxLength={254}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button type="submit" variant="outline" disabled={busy}>
          Search
        </Button>
        <InvitationFilter filter={filter} apply={apply} busy={busy} />
      </form>
    </div>
  );
}
