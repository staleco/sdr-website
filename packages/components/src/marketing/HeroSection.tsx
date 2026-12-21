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
}

export function HeroSection({ ref, videoSrc }: HeroSectionProps) {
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
              <span className={styles.serifWord}>SDR IS A</span>
              <span className={styles.blackWord}>SYSTEM</span>
            </span>
            <span className={styles.mobileLine}>
              <span className={styles.blackWord}>DESIGN RECORD</span>
            </span>
            <span className={styles.mobileLine}>
              <span className={styles.serifWord}>FOR</span>
              <span className={styles.blackWord}>DEVELOPERS</span>
            </span>
            <span className={styles.mobileLine}>
              <span className={styles.serifWord}>&amp;</span>
              <span className={styles.blackWord}>AI AGENTS</span>
            </span>
          </h1>
        ) : (
          <h1 id="hero-display-heading" className={styles.displayStatement} data-hero-reveal="">
            <span className={styles.displayLine}>
              <span className={styles.signalDot} aria-hidden="true" />
              {isTablet ? (
                <span className={styles.serifWord}>SDR IS A</span>
              ) : (
                <>
                  <span className={styles.serifWord}>SDR</span>
                  <span className={styles.serifWord}>IS</span>
                  <span className={styles.serifWord}>A</span>
                </>
              )}
              <span className={styles.blackWord}>SYSTEM DESIGN</span>
            </span>
            <span className={styles.displayLine}>
              <span className={styles.blackWord}>RECORD</span>
              <span className={styles.serifWord}>BUILT</span>
              <span className={styles.serifWord}>FOR</span>
            </span>
            <span className={styles.displayLine}>
              <span className={styles.blackWord}>DEVELOPERS</span>
              <span className={styles.serifWord}>AND</span>
              <span className={styles.blackWord}>AI AGENTS</span>
            </span>
            <span className={styles.displayLine}>
              <span className={styles.serifWord}>SHIPPING</span>
              <span className={styles.serifWord}>QUALITY</span>
              <span className={styles.serifWord}>CODE.</span>
            </span>
          </h1>
        )}

        {isTablet ? (
          <p className={styles.heroDescription} data-hero-reveal="">
            Easy access to systems programming, data structures, and algorithms while you code — and
            added structure for AI agents shipping higher-quality code faster.
          </p>
        ) : (
          <div className={styles.subManifesto} data-hero-reveal="">
            <div className={styles.subCol}>
              <div className={styles.subRow}>
                <span>SYSTEMS</span>
                <span>CONCEPTS</span>
              </div>
              <div className={styles.subRow}>
                <span>DS&amp;A</span>
                <span>AT</span>
                <span>FINGERTIPS</span>
              </div>
              <div className={styles.subRow}>
                <span>WHILE</span>
                <span>YOU</span>
                <span>CODE</span>
              </div>
            </div>
            <div className={styles.subCol}>
              <div className={styles.subRow}>
                <span>ADDED</span>
                <span>STRUCTURE</span>
              </div>
              <div className={styles.subRow}>
                <span>FOR</span>
                <span>AI</span>
                <span>AGENTS</span>
              </div>
              <div className={styles.subRow}>
                <span>SPEED</span>
                <span>&amp;</span>
                <span>QUALITY</span>
              </div>
            </div>
          </div>
        )}

        <div className={styles.ctaRow} data-hero-reveal="">
          <SplitTileAction href="#waitlist" label="Join Waitlist" />

          <div className={styles.statusRibbon}>
            <span className={styles.liveDot} aria-hidden="true" />
            <span>ACCESS: INVITE-ONLY</span>
            <span className={styles.ribbonDivider} aria-hidden="true" />
            <span className={styles.ribbonMint}>FREE TIER PLANNED</span>
          </div>
        </div>

        <HeroStage videoSrc={videoSrc} isMobile={isMobile} />
      </div>
    </section>
  );
}
