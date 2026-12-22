import type { Ref } from "react";
import { SplitTileAction } from "../components/SplitTileAction";
import { ThemeArtwork } from "../components/ThemeArtwork";
import { useMediaQuery } from "../use-media-query";
import styles from "./HeroSection.module.css";
import { HeroStage } from "./HeroStage";
import bgHeroDark from "./assets/bg-hero-swiss-dark.svg";
import bgHeroLight from "./assets/bg-hero-swiss-light.svg";

export interface HeroSectionProps {
  readonly ref?: Ref<HTMLElement>;
  readonly videoSrc?: string;
  readonly onJoinWaitlist?: () => void;
}

export function HeroSection({ ref, videoSrc, onJoinWaitlist }: HeroSectionProps) {
  const isTablet = useMediaQuery("(max-width: 1023px)");
  const isMobile = useMediaQuery("(max-width: 639px)");

  return (
    <section ref={ref} className={styles.hero} aria-labelledby="hero-display-heading">
      <ThemeArtwork
        className={styles.bgArt}
        lightSrc={bgHeroLight}
        darkSrc={bgHeroDark}
        loading="eager"
      />

      <div className={styles.inner}>
        {isTablet ? (
          <div className={styles.compactMetaRow} data-hero-reveal="">
            <span className={styles.compactBrand}>(S—D—R)</span>
            <span className={styles.compactMeta}>
              {isMobile ? "WAITLIST · 2026" : "EARLY ACCESS · CLI · API · MCP · 2026"}
            </span>
          </div>
        ) : (
          <>
            <div className={styles.topMetaRow} data-hero-reveal="">
              <div className={styles.metaCoords}>
                <div className={styles.metaLine}>
                  <span>EARLY ACCESS</span>
                  <span className={styles.metaAccent}>WAITLIST</span>
                </div>
                <div className={styles.metaLine}>
                  <span>CLI · API · MCP</span>
                  <span className={styles.metaMuted}>2026</span>
                </div>
              </div>
            </div>

            <p className={styles.microTag} data-hero-reveal="">
              ( S — D — R )
            </p>
          </>
        )}

        {isMobile ? (
          <h1
            id="hero-display-heading"
            className={`${styles.displayStatement} ${styles.displayStatementMobile}`}
            data-hero-reveal=""
          >
            <span className={styles.mobileLine}>
              <span className={styles.signalDot} aria-hidden="true" />
              <span className={styles.serifWord}>SYSTEM</span>
              <span className={styles.blackWord}>DESIGN</span>
            </span>
            <span className={styles.mobileLine}>
              <span className={styles.blackWord}>RECORDS</span>
              <span className={styles.serifWord}>FOR</span>
            </span>
            <span className={styles.mobileLine}>
              <span className={styles.mobileAudience}>DEVELOPERS</span>
              <span className={styles.mobileAudience}>&amp; AI AGENTS</span>
            </span>
            <span className={styles.mobileQuestion}>WHO ASK WHAT WORKS,</span>
            <span className={styles.mobileQuestion}>WHAT IT COSTS, AND WHY.</span>
          </h1>
        ) : (
          <h1 id="hero-display-heading" className={styles.displayStatement} data-hero-reveal="">
            <span className={styles.displayLine}>
              <span className={styles.signalDot} aria-hidden="true" />
              <span className={styles.serifWord}>SYSTEM</span>
              {isTablet ? (
                <span className={styles.blackWord}>DESIGN RECORDS</span>
              ) : (
                <>
                  <span className={styles.serifWord}>DESIGN</span>
                  <span className={styles.blackWord}>RECORDS</span>
                </>
              )}
            </span>
            <span className={styles.displayLine}>
              <span className={styles.serifWord}>FOR</span>
              <span className={styles.blackWord}>DEVELOPERS</span>
              <span className={styles.serifWord}>AND</span>
              <span className={styles.blackWord}>AI AGENTS</span>
            </span>
            <span className={styles.displayLine}>
              <span className={styles.serifWord}>WHO</span>
              <span className={styles.serifWord}>ASK</span>
              <span className={styles.blackWord}>WHAT WORKS,</span>
            </span>
            <span className={styles.displayLine}>
              <span className={styles.serifWord}>WHAT IT</span>
              <span className={styles.serifWord}>COSTS,</span>
              <span className={styles.serifWord}>AND WHY.</span>
            </span>
          </h1>
        )}

        {isTablet ? (
          <p className={styles.heroDescription} data-hero-reveal="">
            Explore systems, data structures, and algorithms through the decisions behind them.
            Compare alternatives, understand trade-offs, and know when a design fits.
          </p>
        ) : (
          <div className={styles.subManifesto} data-hero-reveal="">
            <div className={styles.subCol}>
              <div className={styles.subRow}>
                <span>COMPARE</span>
              </div>
              <div className={styles.subRow}>
                <span>DESIGN</span>
                <span>OPTIONS</span>
              </div>
              <div className={styles.subRow}>
                <span>WHILE</span>
                <span>YOU</span>
                <span>CODE</span>
              </div>
            </div>
            <div className={styles.subCol}>
              <div className={styles.subRow}>
                <span>UNDERSTAND</span>
              </div>
              <div className={styles.subRow}>
                <span>THE</span>
                <span>TRADE-OFFS</span>
              </div>
              <div className={styles.subRow}>
                <span>BEFORE</span>
                <span>YOU</span>
                <span>BUILD</span>
              </div>
            </div>
          </div>
        )}

        <div className={styles.ctaRow} data-hero-reveal="">
          <SplitTileAction href="#waitlist" label="Join Waitlist" onClick={onJoinWaitlist} />

          <div className={styles.statusRibbon}>
            <span className={styles.liveDot} aria-hidden="true" />
            <span>EARLY ACCESS</span>
            <span className={styles.ribbonDivider} aria-hidden="true" />
            <span className={styles.ribbonMint}>WAITLIST OPEN</span>
          </div>
        </div>

        <HeroStage videoSrc={videoSrc} isMobile={isMobile} />
      </div>
    </section>
  );
}
