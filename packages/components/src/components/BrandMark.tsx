import brandMarkUrl from "@staleco/sdr-style/brand-mark.svg";
import styles from "./BrandMark.module.css";

export interface BrandMarkProps {
  size?: number;
  showWordmark?: boolean;
  tag?: string;
}

export function BrandMark({ size = 24, showWordmark = true, tag }: BrandMarkProps) {
  return (
    <span className={styles.brand}>
      <img
        src={brandMarkUrl}
        alt={showWordmark ? "" : "SDR"}
        aria-hidden={showWordmark ? true : undefined}
        width={size}
        height={size}
        className={styles.icon}
      />
      {showWordmark ? <span className={styles.wordmark}>SDR</span> : null}
      {tag ? <span className={styles.tag}>{tag}</span> : null}
    </span>
  );
}
