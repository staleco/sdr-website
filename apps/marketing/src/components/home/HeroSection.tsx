import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import styles from "./HeroSection.module.css";

export interface HeroSectionProps {
  readonly videoSrc?: string;
}

export function HeroSection({ videoSrc }: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        return;
      }
      gsap.from("[data-hero-reveal]", {
        y: 18,
        opacity: 0,
        duration: 0.72,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} className={styles.hero} aria-labelledby="hero-display-heading">
      <div className={styles.studioGridBg} aria-hidden="true" />
      <div className={styles.studioBeam} aria-hidden="true" />

      <div className={styles.inner}>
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

        <h1 id="hero-display-heading" className={styles.displayStatement} data-hero-reveal="">
          <span className={styles.displayLine}>
            <span className={styles.signalDot} aria-hidden="true" />
            <span className={styles.serifWord}>SDR</span>
            <span className={styles.serifWord}>IS</span>
            <span className={styles.serifWord}>A</span>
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

        <div className={styles.ctaRow} data-hero-reveal="">
          <a href="#waitlist" className={styles.splitTileBtn}>
            <span className={styles.splitTileSquare} aria-hidden="true">
              →
            </span>
            <span>Join Waitlist</span>
          </a>

          <div className={styles.statusRibbon}>
            <span className={styles.liveDot} aria-hidden="true" />
            <span>ACCESS: INVITE-ONLY</span>
            <span className={styles.ribbonDivider} aria-hidden="true" />
            <span className={styles.ribbonMint}>FREE TIER PLANNED</span>
          </div>
        </div>

        <div className={styles.stageWrap} data-hero-reveal="">
          <div className={styles.stageFrame}>
            {videoSrc ? (
              <video className={styles.stageVideo} src={videoSrc} autoPlay loop muted playsInline />
            ) : (
              <div
                className={styles.stagePlaceholder}
                role="img"
                aria-label="Architectural studio showreel placeholder for System Design Record"
              >
                <div className={styles.placeholderBeam} aria-hidden="true" />
                <div className={styles.placeholderGrid} aria-hidden="true" />
                <svg
                  className={styles.placeholderDiagram}
                  viewBox="0 0 960 540"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect
                    x="140"
                    y="88"
                    width="240"
                    height="170"
                    stroke="currentColor"
                    strokeOpacity="0.22"
                  />
                  <line
                    x1="140"
                    y1="140"
                    x2="380"
                    y2="140"
                    stroke="currentColor"
                    strokeOpacity="0.16"
                  />
                  <circle
                    cx="640"
                    cy="255"
                    r="128"
                    stroke="currentColor"
                    strokeOpacity="0.2"
                    strokeDasharray="4 6"
                  />
                  <circle cx="640" cy="255" r="76" stroke="var(--sdr-mint)" strokeOpacity="0.5" />
                  <line
                    x1="380"
                    y1="185"
                    x2="512"
                    y2="255"
                    stroke="var(--sdr-mint)"
                    strokeOpacity="0.45"
                  />
                  <circle cx="512" cy="255" r="5" fill="var(--sdr-mint)" />
                  <circle cx="716" cy="255" r="4" fill="var(--sdr-pink)" />
                  <circle cx="640" cy="179" r="4" fill="var(--sdr-gold)" />
                </svg>
                <div className={styles.placeholderGrain} aria-hidden="true" />
              </div>
            )}

            <div className={styles.stageVignette} aria-hidden="true" />

            <div className={styles.specimenCue}>
              <span className={styles.liveDot} aria-hidden="true" />
              <span>SPECIMEN 01 &nbsp;·&nbsp; CLI &amp; MCP &nbsp;·&nbsp; ARCHIVE</span>
            </div>

            <div className={styles.stageCaption}>
              <span>System design records that structure code with you.</span>
              <span className={styles.captionTile}>01</span>
            </div>
          </div>

          <div className={styles.archiveStamp} aria-hidden="true">
            <div className={styles.stampInner}>
              <span className={styles.stampTitle}>{"SDR // RECORDED"}</span>
              <span className={styles.stampSub}>VERIFIED SYSTEM DESIGN · REV 04</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
