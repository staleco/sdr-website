import type { useUser } from "@clerk/clerk-react";
import {
  Avatar,
  Button,
  DataRow,
  InlineAlert,
  ThemeSelector,
  useMediaQuery,
  useTheme,
} from "@staleco/sdr-components";
import { useDashboardAnalytics } from "../components/DashboardAnalytics";
import { PageHeader } from "../components/PageHeader";
import { type AccountView, manageUrl } from "../lib/accounts-url";
import type { AnalyticsConsent } from "../lib/analytics/consent";
import { Security } from "./Security";
import styles from "./Settings.module.css";
import type { Workspace } from "./workspace";

export type User = NonNullable<ReturnType<typeof useUser>["user"]>;
type Limits = Extract<Workspace, { status: "active" }>;

function Identity({ user }: { user: User }) {
  const email = user.primaryEmailAddress;
  const name = user.fullName || user.username || "Personal workspace";
  return (
    <DataRow
      layout="identity"
      label={name}
      leading={
        <Avatar
          className={styles.avatar}
          name={name}
          src={user.hasImage ? user.imageUrl : undefined}
        />
      }
      description={
        <>
          {email?.emailAddress ?? "No primary email"}{" "}
          {email?.verification.status === "verified" && (
            <span className={styles.verified}>Verified</span>
          )}
        </>
      }
    >
      <span className={styles.id}>{user.id}</span>
    </DataRow>
  );
}

function Profile({ user, href }: { user: User; href: (view: AccountView) => string | undefined }) {
  const providers = user.externalAccounts.filter((a) => a.verification?.status === "verified");
  return (
    <section className={styles.profile}>
      <header>
        <h2>Profile</h2>
        <a className={styles.control} href={href("profile")}>
          Edit Profile
        </a>
      </header>
      <Identity user={user} />
      {providers.map((account) => {
        const provider = account.provider;
        const supported = provider === "google" || provider === "github";
        return (
          <DataRow
            key={account.id}
            layout="preference"
            label={account.providerTitle()}
            description={account.username ? `@${account.username}` : account.emailAddress}
          >
            <span className={styles.connected}>Connected</span>
            {supported && (
              <a aria-label={`Disconnect ${account.providerTitle()}`} href={href(provider)}>
                Disconnect
              </a>
            )}
          </DataRow>
        );
      })}
      {!providers.length && (
        <DataRow label="Connected accounts" layout="preference">
          <a href={href("providers")}>Manage</a>
        </DataRow>
      )}
    </section>
  );
}

function analyticsStatusCopy(consent: AnalyticsConsent): string {
  switch (consent.state) {
    case "granted":
      return "Optional dashboard analytics is on for Quick Connect setup events.";
    case "refused":
      return "Analytics declined. Optional analytics is off.";
    case "withdrawn":
      return "Consent withdrawn. Optional analytics is off.";
    case "expired":
      return "Your analytics preference expired. Optional analytics is off.";
    case "unavailable":
      return "Could not verify browser storage. Optional analytics is off for this visit.";
    default:
      return "Optional analytics is off by default. Key creation and secrets are never tracked.";
  }
}

function AnalyticsPreference() {
  const { enabled, consent, grant, refuse, withdraw } = useDashboardAnalytics();
  if (!enabled) return null;
  return (
    <section>
      <header>
        <h2>Analytics</h2>
        <span>{consent.state === "granted" ? "Opted in" : "Off"}</span>
      </header>
      <output>{analyticsStatusCopy(consent)}</output>
      <div className={styles.analyticsActions}>
        {consent.state === "granted" ? (
          <Button variant="outline" onClick={withdraw}>
            Withdraw consent
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={grant}>
              Allow analytics
            </Button>
            {consent.state !== "refused" && (
              <Button variant="outline" onClick={refuse}>
                Decline
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function Preferences({ workspace }: { workspace?: Limits }) {
  const { preference, setPreference } = useTheme();
  return (
    <div className={styles.preferences}>
      <section>
        <header>
          <h2>Appearance</h2>Portal theme
        </header>
        <ThemeSelector value={preference} onChange={setPreference} />
        <p>Synced with Archival Paper Light and Obsidian Dark tokens.</p>
      </section>
      <AnalyticsPreference />
      <section>
        <header>
          <h2>Workspace Limits</h2>
          {workspace && <span>{workspace.tier} tier</span>}
        </header>
        {workspace ? (
          <>
            <DataRow label="Account Status">
              <span className={styles.connected}>Active</span>
            </DataRow>
            <DataRow label="Daily Quota" strong>
              {workspace.dailyQuota.toLocaleString("en-US")} req / day
            </DataRow>
            <DataRow label="Active Key Cap" strong>
              {workspace.maxKeys} active keys
            </DataRow>
            {workspace.expiryDays !== undefined && (
              <DataRow label="Default Expiry">{workspace.expiryDays} days</DataRow>
            )}
          </>
        ) : (
          <p>Workspace status and limits are unavailable.</p>
        )}
      </section>
      <section className={styles.danger}>
        <h2>Danger Zone</h2>
        <p>
          Permanently revoke all active API keys and delete your SDR workspace. This action cannot
          be undone.
        </p>
        <Button variant="destructive" disabled>
          Delete Account
        </Button>
        <small>Workspace deletion is unavailable.</small>
      </section>
    </div>
  );
}

export function Settings({
  user,
  sessionId,
  workspace,
}: { user: User; sessionId: string; workspace?: Limits }) {
  const { preference } = useTheme();
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  const href = (view: AccountView) => manageUrl(view, preference);
  return (
    <div className={styles.page}>
      <PageHeader
        title="Settings"
        description={
          mobile
            ? "Identity, security, appearance, and workspace."
            : "Identity, security, appearance, and workspace lifecycle."
        }
        actions="Identity managed via Clerk"
      />
      {!href("profile") && <InlineAlert>Account management is unavailable.</InlineAlert>}
      <div className={styles.columns}>
        <div className={styles.identity}>
          <Profile user={user} href={href} />
          <Security user={user} currentId={sessionId} href={href} />
        </div>
        <Preferences workspace={workspace} />
      </div>
    </div>
  );
}
