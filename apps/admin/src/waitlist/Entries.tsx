import type { WaitlistChange, WaitlistEntry } from "@staleco/sdr-api-client/waitlist";
import { Badge, Button, DataTable } from "@staleco/sdr-components";
import { useState } from "react";
import { invitationLabels } from "./Controls";
import styles from "./Waitlist.module.css";

interface Actions {
  busy: boolean;
  change: (input: WaitlistChange) => void;
}

function RowActions({ entry, change, busy }: Actions & { entry: WaitlistEntry }) {
  const [confirming, setConfirming] = useState(false);
  const { id, email, canResend, invitation } = entry;
  if (confirming) {
    return (
      <div className={styles.actions}>
        <span>Remove {email} and invalidate its links?</span>
        <Button variant="outline" disabled={busy} onClick={() => setConfirming(false)}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          disabled={busy}
          onClick={() => {
            setConfirming(false);
            change({ action: "remove", id });
          }}
        >
          Confirm removal
        </Button>
      </div>
    );
  }
  return (
    <div className={styles.actions}>
      {canResend && (
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => change({ action: "resend", id })}
        >
          {invitation === "none" ? "Resend verification" : "Resend invitation"}
        </Button>
      )}
      <Button variant="outline" disabled={busy} onClick={() => setConfirming(true)}>
        Remove
      </Button>
    </div>
  );
}

export function Entries({ entries, ...actions }: Actions & { entries: WaitlistEntry[] }) {
  return (
    <DataTable
      caption="Waitlist addresses"
      hideCaption
      layout="detailed"
      rows={entries}
      rowKey={(entry) => entry.id}
      empty="No addresses match these filters."
      columns={[
        { id: "email", label: "Email", render: (entry) => entry.email },
        {
          id: "status",
          label: "Membership",
          render: ({ status }) =>
            status === "confirmed" ? (
              <Badge>Confirmed</Badge>
            ) : (
              <Badge treatment="outline">Pending</Badge>
            ),
        },
        { id: "date", label: "Requested / joined (UTC)", render: (entry) => entry.date },
        {
          id: "invitation",
          label: "Invitation",
          render: (entry) => invitationLabels[entry.invitation],
        },
        {
          id: "actions",
          label: "Actions",
          render: (entry) => <RowActions entry={entry} {...actions} />,
        },
      ]}
    />
  );
}
