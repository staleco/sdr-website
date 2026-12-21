import { CliCommandStrip } from "../components/CliCommandStrip";
import { ThemeArtwork } from "../components/ThemeArtwork";
import styles from "./IndexSection.module.css";
import ringsDark from "./assets/accent-rings-dark.svg";
import ringsLight from "./assets/accent-rings-light.svg";

const SPEC_ROWS = [
  { title: "SYSTEMS PROGRAMMING", detail: "MEMORY · CONCURRENCY · LOCKS" },
  { title: "DATA STRUCTURES", detail: "COMPLEXITY · CACHE LOCALITY" },
  { title: "ALGORITHMS", detail: "VERIFIED TS · PYTHON · GO" },
  { title: "OFFLINE GO CLI", detail: "EMBEDDED + REMOTE MODE" },
  { title: "SCOPED MCP SERVER", detail: "POST /MCP · MCP:CONNECT" },
  { title: "EARLY ACCESS", detail: "WAITLISTED · FREE TIER PLANNED" },
] as const;

export function IndexSection() {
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

            <ThemeArtwork
              className={styles.orbitalRings}
              lightSrc={ringsLight}
              darkSrc={ringsDark}
              loading="lazy"
            />

            <div className={styles.cliSlot}>
              <CliCommandStrip
                command="sdr query lock-free-ring --mcp"
                copyLabel="Copy SDR CLI query command"
              />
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
                <span
                  className={`${styles.paperBtnTile} ${styles.paperBtnTileLight}`}
                  aria-hidden="true"
                >
                  ↗
                </span>
                <span
                  className={`${styles.paperBtnTile} ${styles.paperBtnTileDark}`}
                  aria-hidden="true"
                >
                  →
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
