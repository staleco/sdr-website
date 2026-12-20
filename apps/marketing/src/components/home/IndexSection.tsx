import { useEffect, useRef, useState } from "react";
import styles from "./IndexSection.module.css";

const CLI_SNIPPET = "sdr query lock-free-ring --mcp";

const SPEC_ROWS = [
  { title: "SYSTEMS PROGRAMMING", detail: "MEMORY · CONCURRENCY · LOCKS" },
  { title: "DATA STRUCTURES", detail: "COMPLEXITY · CACHE LOCALITY" },
  { title: "ALGORITHMS", detail: "VERIFIED TS · PYTHON · GO" },
  { title: "OFFLINE GO CLI", detail: "EMBEDDED + REMOTE MODE" },
  { title: "SCOPED MCP SERVER", detail: "POST /MCP · MCP:CONNECT" },
  { title: "EARLY ACCESS", detail: "WAITLISTED · FREE TIER PLANNED" },
] as const;

export function IndexSection() {
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(CLI_SNIPPET);
    } catch {
      // Clipboard may be unavailable in restricted contexts; still confirm intent.
    }
    setCopied(true);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className={styles.section} aria-labelledby="index-section-heading">
      <div className={styles.inner}>
        <div className={styles.topRule} />

        <div className={styles.grid}>
          <div className={styles.leftCol}>
            <p id="index-section-heading" className={styles.eyebrow}>
              SYSTEM DESIGN RECORD
            </p>

            <div className={styles.numeralLockup}>
              <span className={styles.numeral}>05</span>
              <span className={styles.verticalRule} aria-hidden="true" />
              <div className={styles.numeralMeta}>
                <span className={styles.numeralMint}>SYSTEM DESIGN RECORD</span>
                <span className={styles.numeralSub}>INSTANT ACCESS &amp; AGENT STRUCTURE</span>
              </div>
            </div>

            <svg
              className={styles.orbitalRings}
              viewBox="0 0 136 136"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="68"
                cy="68"
                r="60"
                stroke="currentColor"
                strokeOpacity="0.24"
                strokeDasharray="3 4"
              />
              <circle cx="68" cy="68" r="40" stroke="currentColor" strokeOpacity="0.28" />
              <circle cx="68" cy="68" r="18" stroke="currentColor" strokeOpacity="0.35" />
              <line x1="68" y1="4" x2="68" y2="132" stroke="currentColor" strokeOpacity="0.16" />
              <line x1="4" y1="68" x2="132" y2="68" stroke="currentColor" strokeOpacity="0.16" />
              <circle cx="68" cy="8" r="4.5" fill="var(--sdr-mint)" />
              <circle cx="108" cy="68" r="4" fill="var(--sdr-pink)" />
              <circle cx="52" cy="84" r="3.5" fill="var(--sdr-gold)" />
              <circle cx="68" cy="68" r="3" fill="currentColor" />
            </svg>

            <div className={styles.cliStrip}>
              <code className={styles.cliCode}>
                <span className={styles.cliPrompt}>$</span> {CLI_SNIPPET}
              </code>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className={styles.copyTile}
                aria-label="Copy SDR CLI query command"
              >
                {copied ? "OK" : "CP"}
              </button>
              <span className={styles.srOnly} aria-live="polite">
                {copied ? "Copied CLI command to clipboard" : ""}
              </span>
            </div>
          </div>

          <div className={styles.rightCol}>
            <span className={styles.watermark} aria-hidden="true">
              S.
            </span>

            <ul className={styles.specList}>
              {SPEC_ROWS.map((row) => (
                <li key={row.title} className={styles.specRow}>
                  <span className={styles.specTitle}>{row.title}</span>
                  <span className={styles.specDetail}>{row.detail}</span>
                </li>
              ))}
            </ul>

            <div className={styles.ctaRow}>
              <span className={styles.ctaLabel}>REQUEST EARLY ACCESS</span>
              <a href="#waitlist" className={styles.paperShadowBtn}>
                <span className={styles.paperBtnTile} aria-hidden="true">
                  ↗
                </span>
                <span>Request Access</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
