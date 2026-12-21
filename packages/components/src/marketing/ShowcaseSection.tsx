import { ThemeArtwork } from "../components/ThemeArtwork";
import { useMediaQuery } from "../use-media-query";
import { MarketingLink, type NavigationProps } from "./MarketingLink";
import { McpContextBridge } from "./McpContextBridge";
import { ShowcaseCompact } from "./ShowcaseCompact";
import styles from "./ShowcaseSection.module.css";
import type { SpecimenElement } from "./SpecimenProps";
import plateRingDark from "./assets/accent-plate-ring-dark.svg";
import plateRingLight from "./assets/accent-plate-ring-light.svg";
import bgShowcaseDark from "./assets/bg-showcase-blueprint-dark.svg";
import bgShowcaseLight from "./assets/bg-showcase-graph-light.svg";

export interface ShowcaseSectionProps extends NavigationProps {
  readonly Plate?: SpecimenElement;
}

export function ShowcaseSection({ Link = MarketingLink, Plate = "div" }: ShowcaseSectionProps) {
  const isTablet = useMediaQuery("(max-width: 1023px)");
  const isMobile = useMediaQuery("(max-width: 639px)");

  return (
    <section id="developers" className={styles.section} aria-labelledby="showcase-heading">
      <ThemeArtwork
        className={styles.bgArt}
        lightSrc={bgShowcaseLight}
        darkSrc={bgShowcaseDark}
        loading="lazy"
      />

      <div className={styles.inner}>
        <div className={styles.folderTab} aria-hidden="true">
          <span className={styles.folderTabIndex}>02</span>
          <span className={styles.folderTabLabel}>HOW SDR WORKS</span>
        </div>

        {isTablet ? (
          <ShowcaseCompact isMobile={isMobile} Link={Link} />
        ) : (
          <>
            <div className={styles.headerRow}>
              <h2 id="showcase-heading" className={styles.heading}>
                HOW SDR WORKS
              </h2>
              <p className={styles.headerMeta}>TWO AUDIENCES &nbsp;·&nbsp; ONE RECORD FORMAT</p>
            </div>

            <div className={styles.indentedBody}>
              <article className={`${styles.row} ${styles.rowDev}`}>
                <div className={styles.rowColLeft}>
                  <span className={styles.rowIndex}>R — 1</span>
                  <h3 className={styles.devDisplayTitle}>Instant Access</h3>
                  <span className={styles.rowAudience}>FOR DEVELOPERS</span>
                </div>

                <Plate className={styles.specimenPlate}>
                  <ThemeArtwork
                    className={styles.plateRing}
                    lightSrc={plateRingLight}
                    darkSrc={plateRingDark}
                    loading="lazy"
                  />
                  <span className={styles.plateVerticalTag}>1.1 &nbsp;DEV</span>
                  <div className={styles.plateFooter}>
                    <span>CLI &nbsp;·&nbsp; API &nbsp;·&nbsp; ZERO CONTEXT SWITCH</span>
                  </div>
                </Plate>

                <div className={styles.rowColMeta}>
                  <div className={styles.metaBlock}>
                    <span className={styles.metaKey}>DEV VALUE</span>
                    <div className={styles.metaValues}>
                      <span>SYSTEMS PROGRAMMING</span>
                      <span>DATA STRUCTURES</span>
                      <span>ALGORITHMS</span>
                    </div>
                  </div>
                  <div className={styles.metaBlock}>
                    <span className={styles.metaKey}>ACCESS</span>
                    <div className={styles.metaValues}>
                      <span>OFFLINE GO CLI</span>
                      <span>AUTHENTICATED API</span>
                      <span>WHILE YOU CODE</span>
                    </div>
                  </div>
                </div>
              </article>

              <article id="agents" className={`${styles.row} ${styles.rowAgents}`}>
                <div className={styles.rowColLeft}>
                  <span className={styles.rowIndex}>R — 2</span>
                  <McpContextBridge />
                  <span className={styles.rowAudience}>FOR AI AGENTS</span>
                </div>

                <div className={styles.rowColMeta}>
                  <div className={styles.metaBlock}>
                    <span className={styles.metaKey}>ADDED STRUCTURE</span>
                    <div className={styles.metaValues}>
                      <span>HIGHER CODE QUALITY</span>
                      <span>FASTER CONVERGENCE</span>
                      <span>LESS REWORK</span>
                    </div>
                  </div>
                  <div className={styles.metaBlock}>
                    <span className={styles.metaKey}>PROTOCOL</span>
                    <div className={styles.metaValues}>
                      <span>MCP:CONNECT SCOPE</span>
                      <span>REMOTE HTTP + STDIO</span>
                      <span>DETERMINISTIC SCHEMAS</span>
                    </div>
                  </div>
                </div>
              </article>

              <Link to="/capabilities" className={styles.exploreRow}>
                <span>EXPLORE SYSTEM DESIGN DOCS</span>
                <span className={styles.exploreArrow} aria-hidden="true">
                  →
                </span>
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
