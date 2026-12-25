import { useEffect, useRef, useState } from "react";
import { SplitTileAction } from "../components/SplitTileAction";
import { NumberedRow } from "../navigation/Navigation";
import { useMediaQuery } from "../use-media-query";
import { useTheme } from "../use-theme";
import { MarketingLink, type NavigationProps } from "./MarketingLink";
import styles from "./SiteHeader.module.css";

export interface SiteHeaderProps extends NavigationProps {
  readonly signInHref?: string;
  readonly docsHref?: string;
  readonly onDocsClick?: () => void;
}

const sections = [
  { label: "HOME", to: "/" },
  { label: "DEVELOPERS", to: "/", hash: "developers" },
  { label: "AGENTS", to: "/", hash: "agents" },
  { label: "DOCS ↗", to: "/capabilities" },
] as const;

function useMobileDrawer() {
  const [menuOpen, setMenuOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const isMobile = useMediaQuery("(max-width: 639px)");

  useEffect(() => {
    if (!isMobile) setMenuOpen(false);
  }, [isMobile]);

  useEffect(() => {
    const dialog = drawer.current;
    if (!menuOpen || !dialog) return;
    dialog.showModal();
    return () => {
      dialog.close();
      trigger.current?.focus({ preventScroll: true });
    };
  }, [menuOpen]);

  return { menuOpen, setMenuOpen, drawer, trigger };
}

function DrawerLinks({
  Link = MarketingLink,
  signInHref,
  docsHref,
  onDocsClick,
  closeMenu,
}: SiteHeaderProps & { closeMenu: () => void }) {
  return (
    <nav className={styles.drawerLinks} aria-label="Mobile">
      <p className={styles.drawerKicker}>NAVIGATION &nbsp;·&nbsp; ( S — D — R )</p>
      {sections.map(({ label, ...target }, index) =>
        target.to === "/capabilities" && docsHref ? (
          <a
            key={label}
            href={docsHref}
            rel="noopener noreferrer"
            className={styles.drawerRow}
            onClick={() => {
              onDocsClick?.();
              closeMenu();
            }}
          >
            {label}
            <span className={styles.drawerIndex}>0{index + 1}</span>
          </a>
        ) : (
          <Link key={label} {...target} className={styles.drawerRow} onClick={closeMenu}>
            {label}
            <span className={styles.drawerIndex}>0{index + 1}</span>
          </Link>
        ),
      )}
      {signInHref && (
        <NumberedRow index={5} href={signInHref} onClick={closeMenu} className={styles.drawerRow}>
          SIGN IN
        </NumberedRow>
      )}
      <Link to="/" hash="waitlist" className={styles.drawerRow} onClick={closeMenu}>
        WAITLIST <span className={styles.drawerIndex}>{signInHref ? "06" : "05"}</span>
      </Link>
    </nav>
  );
}

function MobileNavigation({
  Link = MarketingLink,
  signInHref,
  docsHref,
  onDocsClick,
  toggleTheme,
  themeLabel,
}: SiteHeaderProps & { toggleTheme: () => void; themeLabel: string }) {
  const { menuOpen, setMenuOpen, drawer, trigger } = useMobileDrawer();
  const closeMenu = () => setMenuOpen(false);
  function mobileBar(open: boolean) {
    return (
      <div className={styles.mobileBar}>
        <Link to="/" className={`${styles.cell} ${styles.mobileBrand}`} onClick={closeMenu}>
          SDR
        </Link>
        <Link
          to="/"
          hash="waitlist"
          className={`${styles.cell} ${styles.waitlistCell}`}
          onClick={closeMenu}
        >
          WAITLIST
        </Link>
        <button
          ref={open ? undefined : trigger}
          type="button"
          className={`${styles.cell} ${styles.mobileToggle}`}
          aria-expanded={menuOpen}
          aria-controls="sdr-mobile-drawer"
          onClick={() => setMenuOpen(!open)}
        >
          {open ? "CLOSE ×" : "MENU ≡"}
        </button>
      </div>
    );
  }

  return (
    <>
      {mobileBar(false)}

      <dialog
        id="sdr-mobile-drawer"
        ref={drawer}
        className={styles.drawer}
        aria-label="Mobile navigation"
        onCancel={closeMenu}
      >
        {mobileBar(true)}
        <DrawerLinks
          Link={Link}
          signInHref={signInHref}
          docsHref={docsHref}
          onDocsClick={onDocsClick}
          closeMenu={closeMenu}
        />

        <div className={styles.drawerFooter}>
          <button
            type="button"
            onClick={toggleTheme}
            className={styles.drawerThemeRow}
            aria-label={`Switch to ${themeLabel.toLowerCase()} theme`}
          >
            <span>APPEARANCE</span>
            <span className={styles.drawerThemeValue}>
              <span className={styles.themeDot} aria-hidden="true" />
              <span>{themeLabel}</span>
            </span>
          </button>

          <SplitTileAction
            label="Join Waitlist"
            onClick={closeMenu}
            renderLink={(props) => <Link to="/" hash="waitlist" {...props} />}
          />

          <p className={styles.drawerFootnote}>EARLY ACCESS &nbsp;·&nbsp; SDR WAITLIST</p>
        </div>
      </dialog>
    </>
  );
}

export function SiteHeader({
  signInHref,
  docsHref,
  onDocsClick,
  Link = MarketingLink,
}: SiteHeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const isCompactNav = useMediaQuery("(max-width: 1023px)");
  const nextThemeFull = theme === "light" ? "OBSIDIAN DARK" : "PAPER LIGHT";
  return (
    <header className={styles.header} data-native={Link === MarketingLink}>
      <nav className={styles.desktopNav} aria-label="Primary">
        {sections.map(({ label, ...target }) =>
          target.to === "/capabilities" && docsHref ? (
            <a
              key={label}
              href={docsHref}
              rel="noopener noreferrer"
              className={styles.cell}
              onClick={onDocsClick}
            >
              {label}
            </a>
          ) : (
            <Link key={label} {...target} className={styles.cell}>
              {isCompactNav && label === "DEVELOPERS" ? "DEVS" : label}
            </Link>
          ),
        )}
        {signInHref && (
          <a href={signInHref} className={styles.cell}>
            SIGN IN
          </a>
        )}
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
          <span>{theme === "light" ? "OBSIDIAN" : "PAPER"}</span>
        </button>
      </nav>
      <MobileNavigation
        Link={Link}
        signInHref={signInHref}
        docsHref={docsHref}
        onDocsClick={onDocsClick}
        toggleTheme={toggleTheme}
        themeLabel={nextThemeFull}
      />
    </header>
  );
}
