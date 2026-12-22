import {
  AccountAccess,
  type AccountStatus,
  AccountSummary,
  DataRow,
  InlineAlert,
  LinkButton,
  SplitTileAction,
  useMediaQuery,
} from "@staleco/sdr-components";
import { useState } from "react";
import { documentationUrl } from "../lib/accounts-url";
import styles from "./RestrictedAccount.module.css";

const support = "support@sdr.staleco.com";
const contact = `mailto:${support}`;
const states = {
  waitlisted: {
    title: "You’re on the waitlist.",
    short:
      "Your SDR account is registered as early access rolls out in waves. We’ll email you when your workspace opens.",
    description:
      "Your SDR account is registered, and early access is rolling out in small waves. We’ll email you when your workspace opens for API keys, CLI sync, and Remote MCP access.",
    hint: "While you wait, all public System Design Records and CLI reference guides remain open to browse.",
    rows: [
      ["API Keys", "Unlocks on invite"],
      ["Public Docs", "Available now"],
    ],
    next: "What happens next",
    detail:
      "No action is required. Once your invite activates, refresh this workspace to see API key and usage tools.",
  },
  inactive: {
    title: "Workspace inactive.",
    short:
      "This workspace is paused. Existing API keys are disabled until your account is reactivated.",
    description:
      "This workspace is currently paused. Existing API keys are disabled and cannot authenticate against the SDR CLI, HTTP API, or Remote MCP server until your account is reactivated.",
    hint: "Your account profile and workspace preferences remain preserved while access is paused.",
    rows: [
      ["Existing Keys", "Temporarily paused"],
      ["Account Data", "Preserved"],
    ],
    next: "How to restore access",
    detail:
      "Email support to request reactivation. The team can review your workspace and help you restore access.",
  },
  suspended: {
    title: "Access suspended.",
    short:
      "API key provisioning and query access are suspended. Contact support to review the hold and restore access.",
    description:
      "API key provisioning and query access have been suspended for this workspace. Reach out to our team to review the hold and restore access.",
    hint: "Contact support from your account email so our team can locate your workspace quickly.",
    rows: [
      ["API Access", "Disabled"],
      ["Support", support],
    ],
    next: "Resolving a hold",
    detail:
      "Contact support for an account review. API access remains disabled until the workspace is cleared.",
  },
} as const;

interface Props {
  status: AccountStatus;
  email: string;
  onSignOut: () => Promise<void>;
}

function AccessActions({ status, onSignOut }: Omit<Props, "email">) {
  const [state, setState] = useState<"idle" | "pending" | "failed">("idle");
  async function exit() {
    setState("pending");
    try {
      await onSignOut();
    } catch {
      setState("failed");
    }
  }
  const docs = documentationUrl();
  if (status === "inactive")
    return (
      <>
        <SplitTileAction
          treatment="split"
          label="Request Reactivation"
          href={`${contact}?subject=SDR%20workspace%20reactivation`}
        />
        <a href={contact}>Contact support</a>
      </>
    );
  return (
    <>
      {status === "suspended" ? (
        <LinkButton variant="outline" href={contact}>
          Contact Support →
        </LinkButton>
      ) : (
        docs && (
          <SplitTileAction treatment="split" icon="↗" label="Read Documentation" href={docs} />
        )
      )}
      <button type="button" disabled={state === "pending"} onClick={exit}>
        {status === "waitlisted" ? "Switch account" : "Sign out"}
      </button>
      {state === "failed" && <InlineAlert tone="error">Could not sign out. Try again.</InlineAlert>}
    </>
  );
}

export function RestrictedAccount({ status, email, onSignOut }: Props) {
  const copy = states[status];
  const compact = useMediaQuery("(max-width: 47.99rem)");
  return (
    <div className={styles.page} data-state={status}>
      <header>
        Account Access <span>{email}</span>
      </header>
      <div className={styles.layout}>
        <AccountAccess
          status={status}
          heading={copy.title}
          footer={!compact && copy.hint}
          actions={<AccessActions status={status} onSignOut={onSignOut} />}
        >
          {compact ? copy.short : copy.description}
        </AccountAccess>
        <AccountSummary
          status={status}
          heading="Account Summary"
          footer={
            <>
              <strong>{copy.next}</strong>
              {copy.detail}
            </>
          }
        >
          <DataRow label="Account">{email || "No primary email"}</DataRow>
          <DataRow label="Status">
            <span className={styles.status}>{status}</span>
          </DataRow>
          {copy.rows.map(([label, value]) => (
            <DataRow key={label} label={label}>
              {value}
            </DataRow>
          ))}
        </AccountSummary>
      </div>
      <footer>
        Public docs remain browsable in Documentation.<a href={contact}>{support}</a>
      </footer>
    </div>
  );
}
