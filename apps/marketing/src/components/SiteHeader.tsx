import { BrandMark, LinkButton, ThemeToggle } from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { buildAccountsHref } from "../lib/accounts-url";
import styles from "./SiteHeader.module.css";

export function SiteHeader() {
  const signInHref = buildAccountsHref("/sign-in");
  const accountsHref = buildAccountsHref("/");

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to="/" className={styles.brandLink} aria-label="SDR Home">
          <BrandMark size={24} tag="v0.1.0" />
        </Link>

        <nav className={styles.nav} aria-label="Primary">
          <Link to="/" className={styles.navLink}>
            Overview
          </Link>
          <Link to="/capabilities" className={styles.navLink}>
            Capabilities
          </Link>
          <Link to="/access" className={styles.navLink}>
            Access
          </Link>
        </nav>

        <div className={styles.actions}>
          <ThemeToggle />
          <LinkButton variant="secondary" href={signInHref}>
            Sign In
          </LinkButton>
          <LinkButton variant="primary" href={accountsHref}>
            Get an Account →
          </LinkButton>
        </div>
      </div>
    </header>
  );
}
