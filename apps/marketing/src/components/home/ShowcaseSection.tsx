import { Link } from "@tanstack/react-router";
import { motion } from "motion/react";
import styles from "./ShowcaseSection.module.css";

export function ShowcaseSection() {
  return (
    <section id="developers" className={styles.section} aria-labelledby="showcase-heading">
      <div className={styles.mmGridBg} aria-hidden="true" />

      <div className={styles.inner}>
        <div className={styles.folderTab} aria-hidden="true">
          <span className={styles.folderTabIndex}>02</span>
          <span className={styles.folderTabLabel}>HOW SDR WORKS</span>
        </div>

        <div className={styles.headerRow}>
          <h2 id="showcase-heading" className={styles.heading}>
            HOW SDR WORKS
          </h2>
          <p className={styles.headerMeta}>TWO AUDIENCES &nbsp;·&nbsp; ONE RECORD FORMAT</p>
        </div>

        <div className={styles.indentedBody}>
          <article className={`${styles.row} ${styles.rowDev}`}>
            <div className={styles.rowColLeft}>
              <span className={styles.rowIndex}>R — 1</span>
              <h3 className={styles.devDisplayTitle}>Instant Access</h3>
              <span className={styles.rowAudience}>FOR DEVELOPERS</span>
            </div>

            <motion.div
              className={styles.specimenPlate}
              whileHover={{ y: -6, rotate: -0.6 }}
              transition={{ type: "spring", stiffness: 280, damping: 24 }}
            >
              <div className={styles.plateRing} aria-hidden="true" />
              <span className={styles.plateVerticalTag}>1.1 &nbsp;DEV</span>
              <div className={styles.plateFooter}>
                <span>CLI &nbsp;·&nbsp; API &nbsp;·&nbsp; ZERO CONTEXT SWITCH</span>
              </div>
            </motion.div>

            <div className={styles.rowColMeta}>
              <div className={styles.metaBlock}>
                <span className={styles.metaKey}>DEV VALUE</span>
                <div className={styles.metaValues}>
                  <span>SYSTEMS PROGRAMMING</span>
                  <span>DATA STRUCTURES</span>
                  <span>ALGORITHMS</span>
                </div>
              </div>
              <div className={styles.metaBlock}>
                <span className={styles.metaKey}>ACCESS</span>
                <div className={styles.metaValues}>
                  <span>OFFLINE GO CLI</span>
                  <span>AUTHENTICATED API</span>
                  <span>WHILE YOU CODE</span>
                </div>
              </div>
            </div>
          </article>

          <article id="agents" className={`${styles.row} ${styles.rowAgents}`}>
            <div className={styles.rowColLeft}>
              <span className={styles.rowIndex}>R — 2</span>
              <div className={styles.mcpBridge} aria-label="AI Agent to SDR Record to Code flow">
                <span className={styles.bridgeNode}>AI AGENT</span>
                <span className={styles.bridgeArrow} aria-hidden="true">
                  →
                </span>
                <span className={styles.bridgeCenter}>
                  <span className={styles.bridgeDot} aria-hidden="true" />
                  <span className={styles.bridgeCenterText}>
                    <strong>SDR RECORD</strong>
                    <small>SCOPED MCP SPEC</small>
                  </span>
                </span>
                <span className={styles.bridgeArrow} aria-hidden="true">
                  →
                </span>
                <span className={`${styles.bridgeNode} ${styles.bridgeCode}`}>CODE</span>
              </div>
              <span className={styles.rowAudience}>FOR AI AGENTS</span>
            </div>

            <div className={styles.rowColMeta}>
              <div className={styles.metaBlock}>
                <span className={styles.metaKey}>ADDED STRUCTURE</span>
                <div className={styles.metaValues}>
                  <span>HIGHER CODE QUALITY</span>
                  <span>FASTER CONVERGENCE</span>
                  <span>LESS REWORK</span>
                </div>
              </div>
              <div className={styles.metaBlock}>
                <span className={styles.metaKey}>PROTOCOL</span>
                <div className={styles.metaValues}>
                  <span>MCP:CONNECT SCOPE</span>
                  <span>REMOTE HTTP + STDIO</span>
                  <span>DETERMINISTIC SCHEMAS</span>
                </div>
              </div>
            </div>
          </article>

          <Link to="/capabilities" className={styles.exploreRow}>
            <span>EXPLORE SYSTEM DESIGN DOCS</span>
            <span className={styles.exploreArrow} aria-hidden="true">
              →
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
