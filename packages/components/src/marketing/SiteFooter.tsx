import type { ReactNode } from "react";
import { SplitTileAction } from "../components/SplitTileAction";
import { MarketingLink, type NavigationProps } from "./MarketingLink";
import styles from "./SiteFooter.module.css";
import { SiteFooterMarquee } from "./SiteFooterMarquee";

export interface SiteFooterProps extends NavigationProps {
  readonly signInHref?: string;
  readonly docsHref?: string;
  readonly onDocsClick?: () => void;
  readonly email: string;
  readonly status:
    | "idle"
    | "error"
    | "unavailable"
    | "rateLimited"
    | "verifying"
    | "verificationFailed"
    | "submitting"
    | "submitted";
  readonly verification?: ReactNode;
  readonly onEmailChange: (email: string) => void;
  readonly onSubmit: () => void;
}

type CompactFooterProps = Pick<
  SiteFooterProps,
  "signInHref" | "docsHref" | "onDocsClick" | "Link"
> & {
  hideSignup: true;
};

const feedback = {
  idle: "JOIN THE WAITLIST TO BE NOTIFIED WHEN SDR IS AVAILABLE.",
  error: "Enter a valid email address.",
  unavailable: "Waitlist signup is temporarily unavailable. Please check back later.",
  rateLimited: "Too many attempts. Please try again in a minute.",
  verifying: "Complete the security check to join the waitlist.",
  verificationFailed: "We couldn’t verify your request. Please try the security check again.",
  submitting: "Requesting a verification email…",
  submitted: "Check your inbox. Confirm your email to join the waitlist.",
};

function WaitlistForm({
  email,
  status,
  verification,
  onEmailChange,
  onSubmit,
}: Omit<SiteFooterProps, "signInHref" | "docsHref" | "onDocsClick" | "Link">) {
  const pending = status === "submitting" || status === "verifying";
  const submitted = status === "submitted";
  const locked = pending || submitted;
  const failed = !locked && status !== "idle";
  const pendingLabel = status === "verifying" ? "Verifying…" : "Requesting…";
  return (
    <form
      className={styles.waitlistForm}
      data-status={status}
      onSubmit={(event) => {
        event.preventDefault();
        if (!locked) onSubmit();
      }}
      noValidate
    >
      <div className={styles.waitlistFields}>
        <h2 className={styles.waitlistHeading}>GET EARLY ACCESS TO SDR</h2>
        <div className={styles.inputRow}>
          <label htmlFor="waitlist-email" className={styles.srOnly}>
            Email address
          </label>
          <input
            id="waitlist-email"
            name="email"
            type="email"
            maxLength={254}
            autoComplete="email"
            placeholder="YOU@EXAMPLE.COM"
            value={email}
            readOnly={locked}
            onChange={(event) => onEmailChange(event.target.value)}
            aria-invalid={status === "error"}
            aria-describedby="waitlist-feedback"
            className={styles.emailInput}
            required
          />
        </div>
      </div>
      {verification}
      <p id="waitlist-feedback" role={failed ? "alert" : "status"} className={styles.waitlistNote}>
        {feedback[status]}
      </p>
      <SplitTileAction
        className={styles.submitAction}
        type="submit"
        disabled={locked}
        icon={pending ? "···" : submitted ? "✓" : "→"}
        label={pending ? pendingLabel : submitted ? "Requested" : "Join Waitlist"}
      />
    </form>
  );
}

export function SiteFooter({
  signInHref,
  docsHref,
  onDocsClick,
  Link = MarketingLink,
  ...waitlist
}: SiteFooterProps | CompactFooterProps) {
  const hidden = "hideSignup" in waitlist;
  const renderDocsLink = (className?: string) =>
    docsHref ? (
      <a href={docsHref} rel="noopener noreferrer" className={className} onClick={onDocsClick}>
        DOCS ↗
      </a>
    ) : (
      <Link to="/capabilities" className={className}>
        DOCS ↗
      </Link>
    );
  return (
    <footer id={hidden ? undefined : "waitlist"} className={styles.footer} data-compact={hidden}>
      <div className={styles.microBar}>
        <span>STALE CO.</span>
        <div className={styles.microRight}>
          <span>EARLY ACCESS &nbsp;—&nbsp; WAITLIST</span>
          {renderDocsLink(styles.microLink)}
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
              <Link to="/" hash="developers" className={styles.navLink}>
                DEVELOPERS
              </Link>
              <Link to="/" hash="agents" className={styles.navLink}>
                AGENTS
              </Link>
            </div>
            <div className={styles.navGroup}>
              {renderDocsLink(styles.navLink)}
              <Link to="/privacy" className={styles.navLink}>
                PRIVACY
              </Link>
              <Link to="/terms" className={styles.navLink}>
                TERMS
              </Link>
              <Link to="/cookies" className={styles.navLink}>
                COOKIES
              </Link>
              {signInHref && (
                <a href={signInHref} className={styles.navLink}>
                  SIGN IN
                </a>
              )}
            </div>
          </nav>

          <p className={styles.summaryCopy}>
            SDR IS A REFERENCE FOR DEVELOPERS AND AI AGENTS TO COMPARE SYSTEM DESIGNS, UNDERSTAND
            TRADE-OFFS, AND MAKE INFORMED DECISIONS.
          </p>
        </div>

        {!hidden && (
          <div className={styles.waitlistCol}>
            <WaitlistForm {...waitlist} />
          </div>
        )}
      </div>

      <div className={styles.ruleWrap}>
        <div className={styles.solidRule} />
      </div>

      <SiteFooterMarquee />
    </footer>
  );
}
