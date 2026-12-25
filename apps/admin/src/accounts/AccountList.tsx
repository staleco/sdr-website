import type { AccountStatus } from "@staleco/sdr-api-client";
import type {
  AdminAccountStatusChange,
  AdminAccountSummary,
} from "@staleco/sdr-api-client/accounts";
import { ACCOUNT_STATUSES, isAccountStatus } from "@staleco/sdr-api-client/dashboard";
import { Badge, Button, DataTable, useMediaQuery } from "@staleco/sdr-components";
import { useId, useLayoutEffect, useRef, useState } from "react";
import styles from "./Accounts.module.css";

export const STATUS_LABELS: Record<AccountStatus, string> = {
  active: "Active",
  waitlisted: "Waitlisted",
  inactive: "Inactive",
  suspended: "Suspended",
};

interface StatusChangeProps {
  busy: boolean;
  onStatusChange: (change: AdminAccountStatusChange) => void;
}

interface PendingChange {
  userId: string;
  nextStatus: AccountStatus;
}

function StatusBadge({ status }: { status: AccountStatus }) {
  if (status === "active") return <Badge>{STATUS_LABELS[status]}</Badge>;
  return (
    <span className={styles[status]}>
      <Badge treatment="outline">{STATUS_LABELS[status]}</Badge>
    </span>
  );
}

function formatLimits(account: AdminAccountSummary) {
  const { maxActiveKeys, requestsPerDay } = account.limits;
  return `${account.tier} · ${maxActiveKeys} keys · ${requestsPerDay}/day`;
}

function Confirmation({
  account,
  nextStatus,
  busy,
  onConfirm,
  onCancel,
}: {
  account: AdminAccountSummary;
  nextStatus: AccountStatus;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const questionId = useId();
  const panelRef = useRef<HTMLFieldSetElement>(null);
  useLayoutEffect(() => {
    panelRef.current?.querySelector("button")?.focus();
  }, []);

  const destructive = nextStatus === "suspended" || nextStatus === "inactive";
  return (
    <fieldset
      className={styles.confirmation}
      aria-labelledby={questionId}
      ref={panelRef}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) onCancel();
      }}
    >
      <div className={styles.confirmText}>
        <span id={questionId}>
          Change {account.userId} from {STATUS_LABELS[account.status]} to{" "}
          {STATUS_LABELS[nextStatus]}?
        </span>
        <span className={styles.confirmNote}>
          Waitlist membership is not changed automatically.
        </span>
      </div>
      <div className={styles.actions}>
        <Button variant="outline" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant={destructive ? "destructive" : "primary"}
          disabled={busy}
          onClick={onConfirm}
        >
          Confirm change
        </Button>
      </div>
    </fieldset>
  );
}

function StatusControl({
  account,
  draftStatus,
  busy,
  onDraftChange,
  onRequestChange,
}: {
  account: AdminAccountSummary;
  draftStatus: AccountStatus;
  busy: boolean;
  onDraftChange: (next: AccountStatus) => void;
  onRequestChange: () => void;
}) {
  const unchanged = draftStatus === account.status;
  return (
    <div className={styles.control}>
      <select
        className={styles.select}
        aria-label={`Next status for ${account.userId}`}
        value={draftStatus}
        disabled={busy}
        onChange={(event) => {
          const value = event.target.value;
          if (isAccountStatus(value)) onDraftChange(value);
        }}
      >
        {ACCOUNT_STATUSES.map((status) => (
          <option key={status} value={status}>
            {STATUS_LABELS[status]}
          </option>
        ))}
      </select>
      <Button
        variant="outline"
        data-account-action={account.userId}
        aria-label={`Update status for ${account.userId}`}
        disabled={busy || unchanged}
        onClick={onRequestChange}
      >
        Update
      </Button>
    </div>
  );
}

function usePendingStatus({ busy, onStatusChange }: StatusChangeProps) {
  const [drafts, setDrafts] = useState<Record<string, AccountStatus>>({});
  const [pending, setPending] = useState<PendingChange | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const previousRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (pending === null && previousRef.current !== null && !busy) {
      containerRef.current
        ?.querySelector<HTMLButtonElement>(`[data-account-action="${previousRef.current}"]`)
        ?.focus();
    }
    previousRef.current = pending?.userId ?? null;
  }, [pending, busy]);

  function getDraft(account: AdminAccountSummary): AccountStatus {
    return drafts[account.userId] ?? account.status;
  }

  function renderActions(account: AdminAccountSummary) {
    if (pending?.userId === account.userId) return null;
    const draft = getDraft(account);
    return (
      <StatusControl
        account={account}
        draftStatus={draft}
        busy={busy}
        onDraftChange={(next) => setDrafts((prev) => ({ ...prev, [account.userId]: next }))}
        onRequestChange={() => setPending({ userId: account.userId, nextStatus: draft })}
      />
    );
  }

  function renderDetail(account: AdminAccountSummary) {
    if (pending?.userId !== account.userId) return null;
    const nextStatus = pending.nextStatus;
    return (
      <Confirmation
        account={account}
        nextStatus={nextStatus}
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          setPending(null);
          setDrafts((prev) => {
            const copy = { ...prev };
            delete copy[account.userId];
            return copy;
          });
          onStatusChange({ userId: account.userId, status: nextStatus });
        }}
      />
    );
  }

  return { containerRef, renderActions, renderDetail };
}

export function AccountList({
  accounts,
  busy,
  onStatusChange,
}: StatusChangeProps & { accounts: AdminAccountSummary[] }) {
  const { containerRef, renderActions, renderDetail } = usePendingStatus({ busy, onStatusChange });
  const stacked = useMediaQuery("(max-width: 64rem)");

  return (
    <div ref={containerRef} className={styles.entries}>
      {stacked ? (
        <ul className={styles.list}>
          {accounts.map((account) => (
            <li key={account.userId} className={styles.entry}>
              <div className={styles.summary}>
                <strong>{account.userId}</strong>
                <StatusBadge status={account.status} />
              </div>
              <span>{formatLimits(account)}</span>
              <span className={styles.mono}>Updated {account.updatedAt}</span>
              {renderActions(account)}
              {renderDetail(account)}
            </li>
          ))}
        </ul>
      ) : (
        <DataTable
          caption="SDR accounts"
          hideCaption
          layout="detailed"
          rows={accounts}
          rowKey={(account) => account.userId}
          renderDetail={renderDetail}
          columns={[
            { id: "userId", label: "Account", render: (account) => account.userId },
            {
              id: "status",
              label: "Status",
              render: (account) => <StatusBadge status={account.status} />,
            },
            { id: "limits", label: "Tier & limits", render: formatLimits },
            {
              id: "updatedAt",
              label: "Updated (UTC)",
              render: (account) => <span className={styles.mono}>{account.updatedAt}</span>,
            },
            { id: "actions", label: "Status control", render: renderActions },
          ]}
        />
      )}
    </div>
  );
}
