import type { Ref } from "react";
import { ThemeArtwork } from "../components/ThemeArtwork";
import { useMediaQuery } from "../use-media-query";
import styles from "./ManifestoSection.module.css";
import globeDark from "./assets/accent-globe-dark.svg";
import globeLight from "./assets/accent-globe-light.svg";
import bgManifestoDark from "./assets/bg-manifesto-studio-dark.svg";
import bgManifestoLight from "./assets/bg-manifesto-sunlight-light.svg";

export interface ManifestoSectionProps {
  readonly ref?: Ref<HTMLElement>;
}

export function ManifestoSection({ ref }: ManifestoSectionProps) {
  const isTablet = useMediaQuery("(max-width: 1023px)");

  return (
    <section ref={ref} className={styles.section} aria-label="Editorial manifesto">
      <ThemeArtwork
        className={styles.bgArt}
        lightSrc={bgManifestoLight}
        darkSrc={bgManifestoDark}
        loading="lazy"
      />

      <div className={isTablet ? `${styles.inner} ${styles.innerCompact}` : styles.inner}>
        {isTablet ? (
          <>
            <p className={styles.compactText} data-manifesto-line="">
              SDR — BRINGS THE DISCIPLINE OF ARCHITECTURE DECISION RECORDS LIVE INTO YOUR EDITOR,
              GIVING HUMANS CLARITY AND AI AGENTS STRUCTURED CODE.
            </p>
            <ThemeArtwork
              className={styles.compactGlobe}
              lightSrc={globeLight}
              darkSrc={globeDark}
              loading="lazy"
            />
          </>
        ) : (
          <>
            <p className={styles.line} data-manifesto-line="">
              <span>SDR</span>
              <span className={styles.hairlineDash} aria-hidden="true" />
              <span>BRINGS</span>
              <span>THE</span>
              <span>DISCIPLINE</span>
            </p>
            <p className={styles.line} data-manifesto-line="">
              <span>OF</span>
              <span>ARCHITECTURE</span>
              <span>DECISION</span>
              <span>RECORDS</span>
            </p>
            <p className={styles.line} data-manifesto-line="">
              <span>LIVE</span>
              <span>INTO</span>
              <span>YOUR</span>
              <span>EDITOR,</span>
              <span>GIVING</span>
            </p>
            <p className={styles.line} data-manifesto-line="">
              <span>HUMANS</span>
              <span>CLARITY</span>
              <span>AND</span>
              <span>AI</span>
              <span>AGENTS</span>
            </p>
            <p className={styles.line} data-manifesto-line="">
              <span>STRUCTURED</span>
              <ThemeArtwork
                className={styles.globeEmblem}
                lightSrc={globeLight}
                darkSrc={globeDark}
                loading="lazy"
              />
              <span>CODE.</span>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
