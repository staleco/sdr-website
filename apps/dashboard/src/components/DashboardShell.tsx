import {
  AccountFooter,
  Icon,
  InlineAlert,
  NavigationItem,
  NavigationRail,
  TopBar,
  useMediaQuery,
  useTheme,
} from "@staleco/sdr-components";
import { Link, useLinkProps, useLocation } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { documentationUrl } from "../lib/accounts-url";
import styles from "./DashboardShell.module.css";
import "@staleco/sdr-style/surfaces.css";

interface ShellProps {
  name: string;
  detail: string;
  keyCount?: number;
  onSignOut: () => Promise<void>;
  children: ReactNode;
}

function Navigation({ count, tablet }: { count?: number; tablet: boolean }) {
  const docs = documentationUrl();
  const overview = useLinkProps({ to: "/", activeOptions: { exact: true } });
  const keys = useLinkProps({ to: "/keys" });
  const usage = useLinkProps({ to: "/usage" });
  return (
    <>
      <NavigationItem {...overview} href={overview.href ?? "/"} active={!!overview["aria-current"]}>
        Overview
      </NavigationItem>
      <NavigationItem
        {...keys}
        href={keys.href ?? "/keys"}
        active={!!keys["aria-current"]}
        count={tablet ? undefined : count}
      >
        API Keys
      </NavigationItem>
      <NavigationItem {...usage} href={usage.href ?? "/usage"} active={!!usage["aria-current"]}>
        Usage
      </NavigationItem>
      <NavigationItem href="/settings" disabled>
        Settings
      </NavigationItem>
      <NavigationItem className={styles.docs} href={docs ?? ""} disabled={!docs}>
        {tablet ? "Docs" : "Documentation"} <Icon name="arrow-up-right" size={14} />
      </NavigationItem>
    </>
  );
}

function MobileAction({ path }: { path: string }) {
  if (path === "/usage") {
    const docs = documentationUrl();
    return docs ? (
      <a href={docs} className={styles.back}>
        Docs ↗
      </a>
    ) : null;
  }
  return path === "/keys/new" ? (
    <Link to="/keys" className={styles.back}>
      ← Keys
    </Link>
  ) : (
    <Link to="/keys/new" className={styles.mint}>
      + Mint
    </Link>
  );
}

function AccountActions({ onSignOut }: Pick<ShellProps, "onSignOut">) {
  const { theme, toggleTheme } = useTheme();
  const [status, setStatus] = useState<"idle" | "pending" | "failed">("idle");
  async function signOut() {
    setStatus("pending");
    try {
      await onSignOut();
    } catch {
      setStatus("failed");
    }
  }
  return (
    <>
      <button
        type="button"
        className={styles.theme}
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === "light" ? "Obsidian" : "Paper"}`}
      >
        <span>{theme === "light" ? "Paper" : "Obsidian"}</span>
      </button>
      <button
        type="button"
        className={styles.signOut}
        disabled={status === "pending"}
        onClick={signOut}
      >
        {status === "pending" ? "Signing out…" : "Sign out"}
      </button>
      {status === "failed" && (
        <InlineAlert tone="error">Could not sign out. Try again.</InlineAlert>
      )}
    </>
  );
}

export function DashboardShell({ name, detail, keyCount, onSignOut, children }: ShellProps) {
  const desktop = useMediaQuery("(min-width: 75rem)");
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  const wide = useMediaQuery("(min-width: 100rem)");
  const path = useLocation({ select: (location) => location.pathname });
  const usage = path === "/usage";
  const actions = <AccountActions onSignOut={onSignOut} />;
  const footer = (
    <AccountFooter name={name} detail={detail}>
      {actions}
    </AccountFooter>
  );
  const nav = <Navigation count={keyCount} tablet={!mobile && !desktop} />;
  return (
    <div className={styles.shell} data-usage={usage} data-sdr-artwork="" id="overview">
      <a className={styles.skip} href="#content">
        Skip to content
      </a>
      {desktop ? (
        <NavigationRail label="Dashboard" wide={wide && !usage} actions={footer}>
          {nav}
        </NavigationRail>
      ) : (
        <TopBar
          label="Dashboard"
          menuIcon="menu-lines"
          actions={mobile ? <MobileAction path={path} /> : actions}
        >
          {nav}
          {mobile && footer}
        </TopBar>
      )}
      <main id="content" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
