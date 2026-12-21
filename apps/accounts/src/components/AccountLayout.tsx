import type { ReactNode } from "react";
import styles from "./AccountLayout.module.css";
import { Diagram } from "./Diagram";

type Page = "landing" | "signIn" | "signUp" | "account";

function Nameplate() {
  return (
    <h1 className={styles.title}>
      System{" "}
      <span className={styles.record}>
        <span>Design</span> Record
      </span>
    </h1>
  );
}

export function AccountLayout({ page, children }: { page: Page; children: ReactNode }) {
  const landing = page === "landing";
  return (
    <div className={landing ? styles.landing : styles.auth}>
      <div className={styles.editorial}>
        <Nameplate />
        {landing ? children : <Diagram rings={page === "signUp"} />}
      </div>
      <div className={styles.panel}>{landing ? <Diagram /> : children}</div>
    </div>
  );
}
