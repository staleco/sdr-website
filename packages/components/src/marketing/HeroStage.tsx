import styles from "./HeroStage.module.css";
import accentIsometricSeal from "./assets/accent-isometric-seal.svg";
import accentStampFrame from "./assets/accent-stamp-frame.svg";
import heroShowreel from "./assets/hero-showreel.png";

export interface HeroStageProps {
  readonly videoSrc?: string;
  readonly isMobile: boolean;
}

export function HeroStage({ videoSrc, isMobile }: HeroStageProps) {
  return (
    <div className={styles.stageWrap} data-hero-reveal="">
      <div className={styles.stageFrame}>
        {videoSrc ? (
          <video className={styles.stageVideo} src={videoSrc} autoPlay loop muted playsInline />
        ) : (
          <img
            className={styles.stageImage}
            src={heroShowreel}
            alt="Studio illustration of a designer at a desk with system design diagrams and a city skyline"
            width={1536}
            height={864}
          />
        )}

        <div className={styles.stageVignette} aria-hidden="true" />

        <div className={styles.specimenCue}>
          <span className={styles.cueDot} aria-hidden="true" />
          <span>
            {isMobile ? "SPECIMEN 01 · CLI & MCP" : "SPECIMEN 01  ·  CLI & MCP  ·  ARCHIVE"}
          </span>
        </div>

        <div className={styles.stageCaption}>
          <span className={styles.captionText}>
            System design records that structure code with you.
          </span>
          <span className={styles.captionTile}>01</span>
        </div>
      </div>

      <div className={styles.archiveStamp} aria-hidden="true">
        <div className={styles.stampInner}>
          <img className={styles.stampFrame} src={accentStampFrame} alt="" />
          <span className={styles.stampTitle}>{"SDR // RECORDED"}</span>
          <span className={styles.stampSub}>VERIFIED SYSTEM DESIGN · REV 04</span>
        </div>
      </div>

      <img className={styles.sealOrnament} src={accentIsometricSeal} alt="" aria-hidden="true" />
    </div>
  );
}
