import { CapacityBar, DataTable, type TableColumn, useMediaQuery } from "@staleco/sdr-components";
import { MintLink } from "../components/PageHeader";
import { KeyIdentity, ScopeBadges } from "../keys/KeyCells";
import styles from "./ByKey.module.css";
import { type Range, type UsageRow, type WindowProps, formatNumber, percentage } from "./model";

function columns(range: Range, count: number, compact: boolean): TableColumn<UsageRow>[] {
  return [
    { id: "key", label: "Key", render: (row) => <KeyIdentity row={row} /> },
    {
      id: "scopes",
      label: "Scopes",
      render: (row) => <ScopeBadges scopes={row.scopes} muted={!!row.ended} />,
    },
    {
      id: "requests",
      label: `${range} ${compact ? "req" : "requests"}`,
      render: ({ requests }) => (
        <strong>
          {formatNumber(requests)}
          <span> ({percentage(requests, count)}%)</span>
        </strong>
      ),
    },
    {
      id: "share",
      label: "Share",
      render: (row) => {
        const share = percentage(row.requests, count);
        return (
          <div className={styles.share}>
            <CapacityBar label={`${row.name} share`} max={100} value={share} tone={row.tone} />
            <span>{share}%</span>
          </div>
        );
      },
    },
    { id: "used", label: "Last used", render: (row) => row.lastUsed },
    {
      id: "status",
      label: "Status",
      render: (row) =>
        row.expiring ? <span className={styles.warning}>• {row.expires}</span> : row.expires,
    },
  ];
}

function NoActivity({ firstKey }: { firstKey?: boolean }) {
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  if (!firstKey) return <p>No key activity in this window.</p>;
  return (
    <div className={styles.empty}>
      <h3>No recorded key activity yet</h3>
      <p>
        Mint a scoped API key and send your first SDR CLI, HTTP API, or Remote MCP request to see
        per-key totals here.
      </p>
      <MintLink first fullWidth={mobile} />
    </div>
  );
}

export function ByKey({ data, range, firstKey }: WindowProps & { firstKey?: boolean }) {
  const compact = useMediaQuery("(max-width: 74.99rem)");
  const count = data?.count ?? 0;
  const rows = data?.rows ?? [];
  const summary = rows.length ? `${formatNumber(count)} total` : "0 keys";
  const suffix = rows.length
    ? ` · ${range.toLowerCase()}${compact ? "" : " window"}`
    : " in window";
  return (
    <section className={styles.keys} data-empty={!rows.length}>
      <div className={styles.heading}>
        <h2>Usage by API Key</h2>
        {data && (
          <span>
            {summary}
            <span>{suffix}</span>
          </span>
        )}
      </div>
      {!data && <p>Per-key usage is unavailable.</p>}
      {data && !rows.length && <NoActivity firstKey={firstKey} />}
      {rows.length > 0 && (
        <DataTable
          caption={`Usage by API key · ${range}`}
          hideCaption
          layout="distribution"
          rows={rows}
          columns={columns(range, count, compact)}
          rowKey={(row) => row.id}
          rowState={(row) => (row.ended ? "muted" : "standard")}
        />
      )}
    </section>
  );
}
