import styles from "./SiteFooterMarquee.module.css";

const MARQUEE_REPEATS = [0, 1] as const;

export function SiteFooterMarquee() {
  return (
    <div className={styles.marquee} aria-hidden="true">
      <div className={styles.marqueeTrack}>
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
  );
}
