import { SplitTileAction } from "../components/SplitTileAction";
import { ThemeArtwork } from "../components/ThemeArtwork";
import styles from "./IndexSection.module.css";
import { MarketingLink, type NavigationProps } from "./MarketingLink";
import ringsDark from "./assets/accent-rings-dark.svg";
import ringsLight from "./assets/accent-rings-light.svg";

const SPEC_ROWS = [
  { title: "SYSTEMS PROGRAMMING", detail: "MEMORY · CONCURRENCY · I/O" },
  { title: "DATA STRUCTURES", detail: "OPERATIONS · COMPLEXITY · LOCALITY" },
  { title: "ALGORITHMS", detail: "APPROACHES · COSTS · TRADE-OFFS" },
  { title: "OFFLINE CLI", detail: "LOCAL + REMOTE QUERY" },
  { title: "MCP SERVER", detail: "SCOPED AGENT ACCESS" },
  { title: "API", detail: "AUTHENTICATED ACCESS" },
] as const;

function DesignDimensions() {
  return (
    <figure className={styles.figure}>
      <ThemeArtwork
        className={styles.orbitalRings}
        lightSrc={ringsLight}
        darkSrc={ringsDark}
        loading="lazy"
      />
      <figcaption className={styles.legend}>
        FIG. 05 — DESIGN DIMENSIONS
        <ul className={styles.markers}>
          <li>CONSTRAINTS</li>
          <li>EVIDENCE</li>
          <li>TRADE-OFFS</li>
        </ul>
      </figcaption>
    </figure>
  );
}

export function IndexSection({ Link = MarketingLink }: NavigationProps) {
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
                <span className={styles.numeralSub}>DECISIONS, EVIDENCE &amp; TRADE-OFFS</span>
              </div>
            </div>

            <DesignDimensions />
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
              <span className={styles.ctaLabel}>DOCUMENTATION</span>
              <SplitTileAction
                className={styles.paperShadowBtn}
                label="Explore Docs"
                icon="↗"
                renderLink={(props) => <Link to="/capabilities" {...props} />}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
