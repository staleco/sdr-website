import { useState } from "react";
import { useMediaQuery } from "../use-media-query";
import styles from "./SiteFooterMarquee.module.css";

const MARQUEE_REPEATS = [0, 1] as const;

export function SiteFooterMarquee() {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [paused, setPaused] = useState(false);
  const label = paused ? "Resume footer animation" : "Pause footer animation";
  return (
    <div className={styles.marquee}>
      <div className={styles.viewport} aria-hidden="true">
        <div
          className={styles.marqueeTrack}
          style={{ animationPlayState: paused ? "paused" : "running" }}
        >
          {MARQUEE_REPEATS.map((repeat) => (
            <div key={repeat} className={styles.marqueeGroup}>
              <span className={styles.marqueeSans}>SDR</span>
              <span className={styles.marqueeTagMint}>S—D—R</span>
              <span className={styles.marqueeSerif}>SYSTEM DESIGN</span>
              <span className={styles.marqueeTagPink}>S—D—R</span>
              <span className={styles.marqueeItalic}>Record</span>
            </div>
          ))}
        </div>
      </div>
      {!reducedMotion && (
        <button
          type="button"
          className={styles.toggle}
          aria-label={label}
          title={label}
          onClick={() => setPaused((value) => !value)}
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="currentColor">
            <path d={paused ? "M4 2v14l12-7Z" : "M4 2h3v14H4zM11 2h3v14h-3z"} />
          </svg>
        </button>
      )}
    </div>
  );
}
