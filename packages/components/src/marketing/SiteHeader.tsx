import { useEffect, useState } from "react";
import { SplitTileAction } from "../components/SplitTileAction";
import { useMediaQuery } from "../use-media-query";
import { useTheme } from "../use-theme";
import { MarketingLink, type NavigationProps } from "./MarketingLink";
import styles from "./SiteHeader.module.css";

interface DrawerNavItem {
  readonly index: string;
  readonly label: string;
  readonly to?: "/" | "/capabilities";
  readonly hash?: string;
  readonly href?: string;
  readonly active?: boolean;
}

export interface SiteHeaderProps extends NavigationProps {
  readonly signInHref: string;
}

export function SiteHeader({ signInHref, Link = MarketingLink }: SiteHeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const isCompactNav = useMediaQuery("(max-width: 1023px)");
  const nextThemeLabel = theme === "light" ? "OBSIDIAN" : "PAPER";
  const nextThemeFull = theme === "light" ? "OBSIDIAN DARK" : "PAPER LIGHT";

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const drawerItems: readonly DrawerNavItem[] = [
    { index: "01", label: "HOME", to: "/", active: true },
    { index: "02", label: "DEVELOPERS", to: "/", hash: "developers" },
    { index: "03", label: "AGENTS", to: "/", hash: "agents" },
    { index: "04", label: "DOCS ↗", to: "/capabilities" },
    { index: "05", label: "SIGN IN", href: signInHref },
    { index: "06", label: "WAITLIST", to: "/", hash: "waitlist" },
  ];

  return (
    <header className={styles.header}>
      <nav className={styles.desktopNav} aria-label="Primary">
        <Link to="/" className={styles.cell}>
          <span className={styles.activeDot} aria-hidden="true" />
          <span>HOME</span>
        </Link>
        <Link to="/" hash="developers" className={styles.cell}>
          {isCompactNav ? "DEVS" : "DEVELOPERS"}
        </Link>
        <Link to="/" hash="agents" className={styles.cell}>
          AGENTS
        </Link>
        <Link to="/capabilities" className={styles.cell}>
          DOCS ↗
        </Link>
        <a href={signInHref} className={styles.cell}>
          SIGN IN
        </a>
        <Link to="/" hash="waitlist" className={`${styles.cell} ${styles.waitlistCell}`}>
          WAITLIST
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          className={`${styles.cell} ${styles.themeCell}`}
          aria-label={`Switch to ${nextThemeFull.toLowerCase()} theme`}
        >
          <span className={styles.themeDot} aria-hidden="true" />
          <span>{nextThemeLabel}</span>
        </button>
      </nav>

      <div className={styles.mobileBar}>
        <Link to="/" className={`${styles.mobileCell} ${styles.mobileBrand}`} onClick={closeMenu}>
          <span className={styles.activeDotSmall} aria-hidden="true" />
          <span>SDR</span>
        </Link>
        <Link
          to="/"
          hash="waitlist"
          className={`${styles.mobileCell} ${styles.mobileWaitlist}`}
          onClick={closeMenu}
        >
          WAITLIST
        </Link>
        <button
          type="button"
          className={`${styles.mobileCell} ${styles.mobileToggle}`}
          aria-expanded={menuOpen}
          aria-controls="sdr-mobile-drawer"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? "CLOSE ×" : "MENU ≡"}
        </button>
      </div>

      {menuOpen ? (
        <dialog
          id="sdr-mobile-drawer"
          open
          className={styles.drawer}
          aria-label="Mobile navigation"
        >
          <div className={styles.drawerLinks}>
            <p className={styles.drawerKicker}>NAVIGATION &nbsp;·&nbsp; ( S — D — R )</p>
            {drawerItems.map((item) =>
              item.to ? (
                <Link
                  key={item.index}
                  to={item.to}
                  hash={item.hash}
                  className={styles.drawerRow}
                  onClick={closeMenu}
                >
                  <span className={styles.drawerLabelWrap}>
                    {item.active ? <span className={styles.activeDot} aria-hidden="true" /> : null}
                    <span>{item.label}</span>
                  </span>
                  <span className={styles.drawerIndex}>{item.index}</span>
                </Link>
              ) : (
                <a
                  key={item.index}
                  href={item.href}
                  className={styles.drawerRow}
                  onClick={closeMenu}
                >
                  <span className={styles.drawerLabelWrap}>
                    <span>{item.label}</span>
                  </span>
                  <span className={styles.drawerIndex}>{item.index}</span>
                </a>
              ),
            )}
          </div>

          <div className={styles.drawerFooter}>
            <button
              type="button"
              onClick={toggleTheme}
              className={styles.drawerThemeRow}
              aria-label={`Switch to ${nextThemeFull.toLowerCase()} theme`}
            >
              <span className={styles.drawerThemeLabel}>APPEARANCE</span>
              <span className={styles.drawerThemeValue}>
                <span className={styles.themeDot} aria-hidden="true" />
                <span>{nextThemeFull}</span>
              </span>
            </button>

            <SplitTileAction
              label="Join Waitlist"
              onClick={closeMenu}
              renderLink={(props) => <Link to="/" hash="waitlist" {...props} />}
            />

            <p className={styles.drawerFootnote}>
              ACCESS: INVITE-ONLY &nbsp;·&nbsp; FREE TIER PLANNED
            </p>
          </div>
        </dialog>
      ) : null}
    </header>
  );
}
