import { MarketingLink, type NavigationProps } from "./MarketingLink";
import { McpContextBridge } from "./McpContextBridge";
import styles from "./ShowcaseCompact.module.css";

export interface ShowcaseCompactProps extends NavigationProps {
  readonly isMobile: boolean;
}

export function ShowcaseCompact({ isMobile, Link = MarketingLink }: ShowcaseCompactProps) {
  return (
    <div className={styles.body}>
      <div className={styles.headerRow}>
        <h2 id="showcase-heading" className={styles.heading}>
          HOW SDR WORKS
        </h2>
        {isMobile ? null : <p className={styles.headerMeta}>TWO AUDIENCES · ONE RECORD FORMAT</p>}
      </div>

      <article className={`${styles.row} ${styles.rowDev}`}>
        <div className={styles.rowHead}>
          <span className={styles.labelDev}>R — 1 &nbsp;·&nbsp; FOR DEVELOPERS</span>
          <h3 className={styles.title}>Instant Access</h3>
        </div>
        <div className={styles.inFlowPlate}>
          <span className={styles.plateLabel}>1.1 DEV</span>
          <div className={styles.plateCopy}>
            <span>SYSTEMS PROGRAMMING</span>
            <span>DATA STRUCTURES &amp; ALGORITHMS</span>
            <span>CLI · HTTP · ZERO CONTEXT SWITCH</span>
          </div>
        </div>
      </article>

      <article id="agents" className={styles.row}>
        <div className={styles.agentsHead}>
          <span className={styles.labelAgents}>R — 2 &nbsp;·&nbsp; FOR AI AGENTS</span>
          <McpContextBridge />
        </div>
        <div className={styles.summary}>
          <span>ADDED STRUCTURE</span>
          <span>HIGHER CODE QUALITY · FASTER CONVERGENCE</span>
          <span>MCP:CONNECT · DETERMINISTIC SCHEMAS</span>
        </div>
      </article>

      <Link to="/capabilities" className={styles.exploreRow}>
        <span>EXPLORE SYSTEM DESIGN DOCS</span>
        <span className={styles.exploreArrow} aria-hidden="true">
          →
        </span>
      </Link>
    </div>
  );
}
