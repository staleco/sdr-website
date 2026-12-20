import { BrandMark } from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { buildAccountsHref } from "../lib/accounts-url";
import styles from "./SiteFooter.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.meta}>
          <BrandMark size={20} showWordmark={false} />
          <span>STALE CO. · SYSTEMS &amp; DATA REFERENCE</span>
        </div>

        <nav className={styles.links} aria-label="Footer">
          <Link to="/" className={styles.link}>
            Overview
          </Link>
          <Link to="/capabilities" className={styles.link}>
            Capabilities
          </Link>
          <Link to="/access" className={styles.link}>
            Access
          </Link>
          <a href={buildAccountsHref("/sign-in")} className={styles.link}>
            Accounts Portal
          </a>
        </nav>
      </div>
    </footer>
  );
}
