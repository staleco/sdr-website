import type { ReactNode } from "react";
import styles from "./SignalBand.module.css";

export interface SignalBandProps {
  index: string;
  title: string;
  summary: string;
  children: ReactNode;
}

export function SignalBand({ index, title, summary, children }: SignalBandProps) {
  return (
    <section className={styles.band}>
      <div className={styles.inner}>
        <div className={styles.rail}>
          <p className={styles.index}>( {index} )</p>
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.summary}>{summary}</p>
        </div>
        <div className={styles.content}>{children}</div>
      </div>
    </section>
  );
}
