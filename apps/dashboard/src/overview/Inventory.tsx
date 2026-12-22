import {
  ActionLink,
  Badge,
  DataTable,
  EmptyState,
  SplitTileAction,
  type TableColumn,
  useMediaQuery,
} from "@staleco/sdr-components";
import { documentationUrl } from "../lib/accounts-url";
import table from "./Inventory.module.css";
import styles from "./Overview.module.css";
import type { KeyRow, OverviewProps } from "./snapshot";

const columns: TableColumn<KeyRow>[] = [
  {
    id: "key",
    label: "Key",
    render: (key) => (
      <div className={table.identity} data-warning={key.expiring}>
        {key.name}
        <small>{key.masked}</small>
      </div>
    ),
  },
  {
    id: "scopes",
    label: "Scopes",
    render: (key) => (
      <div className={table.scopes}>
        {key.scopes.map((scope) => (
          <Badge key={scope}>{scope}</Badge>
        ))}
      </div>
    ),
  },
  { id: "used", label: "Last used", render: (key) => key.lastUsed },
  {
    id: "expires",
    label: "Expires",
    render: (key) =>
      key.expiring ? <span className={styles.warning}>{key.expires}</span> : key.expires,
  },
  {
    id: "action",
    label: "Actions",
    render: (key) => (
      <button type="button" aria-label={`Revoke ${key.name}`} disabled>
        Revoke
      </button>
    ),
  },
];

function FirstKey({ policy, mobile }: { policy: string; mobile: boolean }) {
  const docs = documentationUrl();
  return (
    <EmptyState
      heading="Mint your first API key"
      footer={policy}
      actions={
        <>
          <SplitTileAction
            label="Mint First Key"
            icon="+"
            treatment="split"
            fullWidth={mobile}
            disabled
          />
          {docs && <ActionLink href={docs}>Browse Quickstart ↗</ActionLink>}
        </>
      }
    >
      {mobile
        ? "Create a scoped key to query SDR from the CLI, HTTP API, or Remote MCP."
        : "Create a scoped key to query System Design Records from the SDR CLI, HTTP API, or an AI coding agent over Remote MCP."}
    </EmptyState>
  );
}

export function Inventory({ snapshot }: OverviewProps) {
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  return (
    <section className={styles.keys} id="keys" tabIndex={-1}>
      <div className={styles.title}>
        <h2>API Keys</h2>
        {snapshot &&
          (mobile
            ? `${snapshot.keys.length} / ${snapshot.keyLimit} active`
            : `${snapshot.keys.length} active · ${snapshot.keyLimit} max`)}
      </div>
      {!snapshot ? (
        <p className={styles.unavailable}>Key inventory and key creation are unavailable.</p>
      ) : snapshot.keys.length ? (
        <div className={table.inventory}>
          <DataTable
            caption="Active API keys"
            hideCaption
            rows={snapshot.keys}
            columns={columns}
            rowKey={(key) => key.id}
          />
          <p>{snapshot.keyPolicy}</p>
        </div>
      ) : (
        <div className={table.first}>
          <FirstKey policy={snapshot.keyPolicy} mobile={mobile} />
        </div>
      )}
    </section>
  );
}
