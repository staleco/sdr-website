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
  const isMobile = useMediaQuery("(max-width: 639px)");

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
              {isMobile
                ? "A DESIGN IS ONLY\nAS GOOD AS THE\nASSUMPTIONS BEHIND IT.\nUNDERSTAND THE\nWORKLOAD."
                : "A DESIGN IS ONLY AS GOOD\nAS THE ASSUMPTIONS BEHIND IT.\nUNDERSTAND THE WORKLOAD."}
              {"\nEXAMINE THE TRADE-OFFS.\nRECORD THE REASONING."}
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
              <span>A DESIGN</span>
              <span className={styles.hairlineDash} aria-hidden="true" />
              <span>IS</span>
              <span>ONLY AS</span>
              <span>GOOD</span>
            </p>
            <p className={styles.line} data-manifesto-line="">
              <span>AS THE</span>
              <span>ASSUMPTIONS</span>
              <span>BEHIND</span>
              <span>IT.</span>
            </p>
            <p className={styles.line} data-manifesto-line="">
              <span>UNDERSTAND</span>
              <span>THE</span>
              <span>WORKLOAD.</span>
            </p>
            <p className={styles.line} data-manifesto-line="">
              <span>EXAMINE</span>
              <span>THE</span>
              <span>TRADE-OFFS.</span>
            </p>
            <p className={styles.line} data-manifesto-line="">
              <span>RECORD THE</span>
              <ThemeArtwork
                className={styles.globeEmblem}
                lightSrc={globeLight}
                darkSrc={globeDark}
                loading="lazy"
              />
              <span>REASONING.</span>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
