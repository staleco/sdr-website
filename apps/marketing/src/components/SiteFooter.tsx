import { Link } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { buildAccountsHref } from "../lib/accounts-url";
import styles from "./SiteFooter.module.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MARQUEE_REPEATS = [0, 1] as const;

export function SiteFooter() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "error" | "submitted">("idle");
  const signInHref = buildAccountsHref("/sign-in");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setStatus("error");
      return;
    }
    setStatus("submitted");
  };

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
          <form className={styles.waitlistForm} onSubmit={handleSubmit} noValidate>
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
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (status !== "idle") {
                    setStatus("idle");
                  }
                }}
                aria-invalid={status === "error"}
                className={styles.emailInput}
              />
            </div>

            <p className={styles.waitlistNote}>
              ACCESS IS CURRENTLY WAITLISTED. A LIMITED FREE DEVELOPER TIER IS PLANNED AND INVITES
              ROLL OUT IN BATCHES.
            </p>

            <div className={styles.submitRow}>
              <button type="submit" className={styles.submitButton}>
                <span className={styles.submitTile} aria-hidden="true">
                  →
                </span>
                <span>Request Access</span>
              </button>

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

      <div className={styles.ruleWrap}>
        <div className={styles.solidRule} />
      </div>

      <div className={styles.marquee} aria-hidden="true">
        <div className={styles.marqueeTrack}>
          {MARQUEE_REPEATS.map((repeat) => (
            <div key={repeat} className={styles.marqueeGroup}>
              <span className={styles.marqueeSans}>SDR</span>
              <span className={styles.marqueeTagMint}>S—D—R</span>
              <span className={styles.marqueeSerif}>SYSTEM DESIGN</span>
              <span className={styles.marqueeTagPink}>S—D—R</span>
              <span className={styles.marqueeItalic}>Record</span>
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}
