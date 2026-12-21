import { SplitTileAction } from "../components/SplitTileAction";
import { MarketingLink, type NavigationProps } from "./MarketingLink";
import styles from "./SiteFooter.module.css";
import { SiteFooterMarquee } from "./SiteFooterMarquee";

export interface SiteFooterProps extends NavigationProps {
  readonly signInHref: string;
  readonly email: string;
  readonly status: "idle" | "error" | "submitted";
  readonly onEmailChange: (email: string) => void;
  readonly onSubmit: () => void;
}

export function SiteFooter({
  signInHref,
  Link = MarketingLink,
  email,
  status,
  onEmailChange,
  onSubmit,
}: SiteFooterProps) {
  return (
    <footer id="waitlist" className={styles.footer}>
      <div className={styles.microBar}>
        <span>STALE CO.</span>
        <div className={styles.microRight}>
          <span>EARLY ACCESS &nbsp;—&nbsp; WAITLIST</span>
          <Link to="/capabilities" className={styles.microLink}>
            DOCS ↗
          </Link>
        </div>
      </div>

      <div className={styles.ruleWrap}>
        <div className={styles.solidRule} />
      </div>
      <div className={styles.dashedSubRule} aria-hidden="true" />

      <div className={styles.columns}>
        <div className={styles.brandCol}>
          <Link to="/" className={styles.wordmark}>
            SDR
            <span className={styles.brandSuffix}> · STALE CO.</span>
          </Link>
        </div>

        <div className={styles.navSummaryCol}>
          <nav className={styles.navGrid} aria-label="Footer">
            <div className={styles.navGroup}>
              <Link to="/" className={styles.navLink}>
                HOME
              </Link>
              <a href="/#developers" className={styles.navLink}>
                DEVELOPERS
              </a>
              <a href="/#agents" className={styles.navLink}>
                AGENTS
              </a>
            </div>
            <div className={styles.navGroup}>
              <Link to="/capabilities" className={styles.navLink}>
                DOCS ↗
              </Link>
              <a href={signInHref} className={styles.navLink}>
                SIGN IN
              </a>
            </div>
          </nav>

          <p className={styles.summaryCopy}>
            SDR IS A SYSTEM DESIGN RECORD PLATFORM GIVING DEVELOPERS INSTANT ACCESS AND AI AGENTS
            STRUCTURED CONTEXT.
          </p>
        </div>

        <div className={styles.waitlistCol}>
          <form
            className={styles.waitlistForm}
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit();
            }}
            noValidate
          >
            <h2 className={styles.waitlistHeading}>JOIN THE EARLY ACCESS WAITLIST</h2>

            <div className={styles.inputRow}>
              <label htmlFor="waitlist-email" className={styles.srOnly}>
                Work email address
              </label>
              <input
                id="waitlist-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="YOU@COMPANY.COM"
                value={email}
                onChange={(event) => onEmailChange(event.target.value)}
                aria-invalid={status === "error"}
                className={styles.emailInput}
              />
            </div>

            <p className={styles.waitlistNote}>
              ACCESS IS CURRENTLY WAITLISTED. A LIMITED FREE DEVELOPER TIER IS PLANNED AND INVITES
              ROLL OUT IN BATCHES.
            </p>

            <div className={styles.submitRow}>
              <SplitTileAction type="submit" label="Request Access" />

              {status === "error" ? (
                <p role="alert" className={styles.feedbackError}>
                  Enter a valid email address.
                </p>
              ) : null}

              {status === "submitted" ? (
                <output className={styles.feedbackSuccess}>
                  Waitlist request noted for {email.trim()} — invites roll out in batches.
                </output>
              ) : null}
            </div>
          </form>
        </div>
      </div>

      <div className={`${styles.ruleWrap} ${styles.marqueeRule}`}>
        <div className={styles.solidRule} />
      </div>

      <SiteFooterMarquee />
    </footer>
  );
}
