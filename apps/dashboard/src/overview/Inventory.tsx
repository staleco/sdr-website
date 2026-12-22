import {
  ActionLink,
  DataTable,
  EmptyState,
  type TableColumn,
  useMediaQuery,
} from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { MintLink } from "../components/PageHeader";
import { KeyIdentity, ScopeBadges } from "../keys/KeyCells";
import type { KeyRow } from "../keys/model";
import { documentationUrl } from "../lib/accounts-url";
import table from "./Inventory.module.css";
import styles from "./Overview.module.css";
import type { OverviewProps } from "./snapshot";

const columns: TableColumn<KeyRow>[] = [
  {
    id: "key",
    label: "Key",
    render: (key) => <KeyIdentity row={key} />,
  },
  {
    id: "scopes",
    label: "Scopes",
    render: (key) => <ScopeBadges scopes={key.scopes} />,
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
          <MintLink first fullWidth={mobile} />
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
        <h2>
          <Link to="/keys">API Keys</Link>
        </h2>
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
