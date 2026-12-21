import { ThemeArtwork, useTheme } from "@staleco/sdr-components";
import type { ReactNode } from "react";
import mark from "../assets/mark.svg";
import moon from "../assets/moon.svg";
import sun from "../assets/sun.svg";
import { publicLinks } from "../lib/redirect";
import styles from "./AccountsShell.module.css";

interface ShellProps {
  children: ReactNode;
  accountMenu?: ReactNode;
}

function ThemeSwitch() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      className={styles.switch}
      type="button"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Switch to Archival Paper" : "Switch to Obsidian"}
    >
      <ThemeArtwork darkSrc={sun} lightSrc={moon} />
    </button>
  );
}

export function AccountsShell({ children, accountMenu }: ShellProps) {
  const { marketing, privacy, terms } = publicLinks();
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <a className={styles.brand} href={marketing}>
          <img src={mark} alt="" />
          SDR
        </a>
        <nav className={styles.nav} aria-label="Primary">
          {accountMenu}
          <ThemeSwitch />
        </nav>
      </header>
      <main className={styles.main}>{children}</main>
      <footer className={styles.footer}>
        <span>© {new Date().getFullYear()} Stale Co.</span>
        {privacy && <a href={privacy}>Privacy</a>}
        {terms && <a href={terms}>Terms</a>}
      </footer>
    </div>
  );
}
