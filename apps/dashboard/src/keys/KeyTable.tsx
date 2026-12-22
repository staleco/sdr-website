import { Button, DataTable, InlineAlert, type TableColumn } from "@staleco/sdr-components";
import { useLayoutEffect, useRef, useState } from "react";
import { KeyIdentity, ScopeBadges } from "./KeyCells";
import type { InventoryProps } from "./KeyInventory";
import styles from "./KeyTable.module.css";
import type { InventoryRow } from "./model";

const columns: TableColumn<InventoryRow>[] = [
  { id: "key", label: "Key", render: (row) => <KeyIdentity row={row} /> },
  {
    id: "scopes",
    label: "Scopes",
    render: (row) => <ScopeBadges scopes={row.scopes} muted={!!row.ended} />,
  },
  { id: "created", label: "Created", render: (row) => row.created },
  { id: "used", label: "Last used", render: (row) => row.lastUsed },
  {
    id: "status",
    label: "Status / Expires",
    render: (row) => (
      <span className={row.expiring ? styles.warning : undefined}>{row.expires}</span>
    ),
  },
];

type TableProps = Pick<InventoryProps, "onRevoke"> & { rows: InventoryRow[]; empty: boolean };

export function KeyTable({ rows, empty, onRevoke }: TableProps) {
  const [selected, setSelected] = useState<string>();
  const target = rows.find((row) => !row.ended && row.id === selected);
  const action: TableColumn<InventoryRow> = {
    id: "action",
    label: "Actions",
    render: (row) =>
      row.ended ? (
        "—"
      ) : (
        <button
          type="button"
          aria-label={`Revoke ${row.name}`}
          disabled={!onRevoke}
          onClick={() => setSelected(row.id)}
        >
          Revoke
        </button>
      ),
  };
  return (
    <div className={styles.table}>
      <DataTable
        caption="All API keys"
        hideCaption
        layout="detailed"
        columns={[...columns, action]}
        rows={rows}
        rowKey={(row) => row.id}
        rowState={(row) => (row.ended ? "muted" : "standard")}
        empty={
          empty
            ? "No keys yet. Mint your first API key to get started."
            : "No keys match these filters."
        }
      />
      {target && onRevoke && (
        <ConfirmRevoke row={target} revoke={onRevoke} close={() => setSelected(undefined)} />
      )}
    </div>
  );
}

interface ConfirmProps {
  row: InventoryRow;
  revoke: (id: string) => Promise<void>;
  close: () => void;
}

function ConfirmRevoke({ row, revoke, close }: ConfirmProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<"idle" | "pending" | "failed">("idle");
  const pending = status === "pending";
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  async function confirm() {
    setStatus("pending");
    try {
      await revoke(row.id);
      close();
    } catch {
      setStatus("failed");
    }
  }
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="revoke-title"
      onCancel={(event) => (pending ? event.preventDefault() : close())}
    >
      <h2 id="revoke-title">Revoke {row.name}?</h2>
      <p>Clients using {row.masked} will lose access immediately. This cannot be undone.</p>
      {status === "failed" && (
        <InlineAlert tone="error">Could not revoke this key. Try again.</InlineAlert>
      )}
      <Button variant="outline" disabled={pending} onClick={close}>
        Cancel
      </Button>
      <Button variant="destructive" disabled={pending} onClick={confirm}>
        {pending ? "Revoking…" : "Revoke key"}
      </Button>
    </dialog>
  );
}
