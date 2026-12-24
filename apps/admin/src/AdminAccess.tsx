import { BrandLockup, Button, SplitTileAction } from "@staleco/sdr-components";
import type { ReactNode } from "react";
import styles from "./AdminAccess.module.css";
import { buildAdminSignInUrl } from "./lib/accounts-url";
import layout from "./routes/index.module.css";

const messages = {
  loading: ["Loading sign-in…", "Connecting to the sign-in service."],
  checking: ["Checking admin access…", "Verifying your session and permissions."],
  denied: ["Admin access required", "Sign in with an account that has admin access."],
  unavailable: [
    "Session unavailable",
    "We couldn’t verify your admin session. Sign in again to continue.",
  ],
  failed: ["Sign-in could not load", "Refresh the page to try again."],
  unconfigured: ["Admin sign-in is not configured", "Contact your administrator for help."],
};

export function AdminHeader({ children }: { children?: ReactNode }) {
  return (
    <header className={layout.header}>
      <div className={layout.bar}>
        <BrandLockup size="compact" tag="ADMIN" />
        {children}
      </div>
    </header>
  );
}

export function AdminAccess({ state }: { state: keyof typeof messages }) {
  const [title, detail] = messages[state];
  const pending = state === "loading" || state === "checking";
  return (
    <div className={layout.shell}>
      <AdminHeader />
      <main className={styles.boundary}>
        <div className={styles.panel}>
          <span className={layout.eyebrow}>SDR Admin</span>
          <div className={styles.message} role={pending ? "status" : "alert"}>
            <h1 className={layout.cardTitle}>{title}</h1>
            <p className={layout.description}>{detail}</p>
          </div>
          {(state === "denied" || state === "unavailable") && (
            <SplitTileAction
              className={layout.action}
              treatment="split"
              label="Sign in"
              href={buildAdminSignInUrl(window.location.pathname)}
            />
          )}
          {state === "failed" && (
            <Button
              variant="outline"
              className={layout.button}
              onClick={() => window.location.reload()}
            >
              Refresh
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}
