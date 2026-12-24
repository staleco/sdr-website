import type { WaitlistChange, WaitlistEntry } from "@staleco/sdr-api-client/waitlist";
import { Badge, Button, DataTable, useMediaQuery } from "@staleco/sdr-components";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { invitationLabels } from "./Controls";
import styles from "./Waitlist.module.css";

interface Actions {
  busy: boolean;
  change: (input: WaitlistChange) => void;
}

interface RowProps extends Actions {
  entry: WaitlistEntry;
  select: (id: number | null) => void;
}

function Confirmation({ entry, busy, change, select }: RowProps) {
  const question = useId();
  const panel = useRef<HTMLFieldSetElement>(null);
  useLayoutEffect(() => {
    panel.current?.querySelector("button")?.focus();
  }, []);
  return (
    <fieldset
      className={styles.confirmation}
      aria-labelledby={question}
      ref={panel}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) select(null);
      }}
    >
      <span id={question}>Remove {entry.email} and invalidate its links?</span>
      <div className={styles.actions}>
        <Button variant="outline" disabled={busy} onClick={() => select(null)}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          disabled={busy}
          onClick={() => {
            select(null);
            change({ action: "remove", id: entry.id });
          }}
        >
          Confirm removal
        </Button>
      </div>
    </fieldset>
  );
}

function RowActions({ entry, change, busy, select }: RowProps) {
  const { id, email, canResend, invitation } = entry;
  const resend = invitation === "none" ? "Resend verification" : "Resend invitation";
  return (
    <div className={styles.actions}>
      {canResend && (
        <Button
          variant="outline"
          aria-label={`${resend} to ${email}`}
          disabled={busy}
          onClick={() => change({ action: "resend", id })}
        >
          {resend}
        </Button>
      )}
      <Button
        variant="outline"
        data-remove={id}
        aria-label={`Remove ${email}`}
        disabled={busy}
        onClick={() => select(id)}
      >
        Remove
      </Button>
    </div>
  );
}

function Membership({ status }: Pick<WaitlistEntry, "status">) {
  return status === "confirmed" ? (
    <Badge>Confirmed</Badge>
  ) : (
    <Badge treatment="outline">Pending</Badge>
  );
}

interface DirectoryProps extends Actions {
  entries: WaitlistEntry[];
}

function useRemoval({ busy, change }: Actions) {
  const [selected, select] = useState<number | null>(null);
  const directory = useRef<HTMLDivElement>(null);
  const previous = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (selected === null && previous.current !== null && !busy) {
      directory.current
        ?.querySelector<HTMLButtonElement>(`[data-remove="${previous.current}"]`)
        ?.focus();
    }
    previous.current = selected;
  }, [selected, busy]);
  return {
    directory,
    actions: (entry: WaitlistEntry) =>
      selected === entry.id ? null : (
        <RowActions entry={entry} busy={busy} change={change} select={select} />
      ),
    detail: (entry: WaitlistEntry) =>
      selected === entry.id ? (
        <Confirmation entry={entry} busy={busy} change={change} select={select} />
      ) : null,
  };
}

type ListProps = Pick<DirectoryProps, "entries"> &
  Pick<ReturnType<typeof useRemoval>, "actions" | "detail">;

function EntryList({ entries, actions, detail }: ListProps) {
  return (
    <ul className={styles.list}>
      {entries.map((entry) => (
        <li key={entry.id} className={styles.entry}>
          <div className={styles.summary}>
            <strong>{entry.email}</strong>
            <Membership status={entry.status} />
          </div>
          <span className={styles.timestamp}>
            {entry.status === "pending" ? "Requested" : "Joined"} · {entry.date} UTC
          </span>
          <span>Invitation: {invitationLabels[entry.invitation]}</span>
          {actions(entry)}
          {detail(entry)}
        </li>
      ))}
    </ul>
  );
}

export function Entries({ entries, ...props }: DirectoryProps) {
  const { directory, actions, detail } = useRemoval(props);
  const stacked = useMediaQuery("(max-width: 64rem)");
  return (
    <div ref={directory} className={styles.entries}>
      {stacked ? (
        <EntryList entries={entries} actions={actions} detail={detail} />
      ) : (
        <DataTable
          caption="Waitlist addresses"
          hideCaption
          layout="detailed"
          rows={entries}
          rowKey={(entry) => entry.id}
          renderDetail={detail}
          columns={[
            { id: "email", label: "Email", render: (entry) => entry.email },
            { id: "date", label: "Requested / joined (UTC)", render: (entry) => entry.date },
            {
              id: "status",
              label: "Membership",
              render: (entry) => <Membership status={entry.status} />,
            },
            {
              id: "invitation",
              label: "Invitation",
              render: (entry) => invitationLabels[entry.invitation],
            },
            { id: "actions", label: "Actions", render: actions },
          ]}
        />
      )}
    </div>
  );
}
