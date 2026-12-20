import { motion } from "motion/react";
import styles from "./SpecimenMosaicSection.module.css";

const DIAL_NUMERALS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

const SWATCHES = [
  { hex: "8CD4B0", color: "var(--sdr-mint)", lightInk: false },
  { hex: "E3A0C3", color: "var(--sdr-pink)", lightInk: false },
  { hex: "CC953E", color: "var(--sdr-gold)", lightInk: false },
  { hex: "1F6B4B", color: "var(--sdr-mint-ink)", lightInk: true },
  { hex: "8F3A67", color: "var(--sdr-rose-ink)", lightInk: true },
] as const;

const CHECKER_CELLS = Array.from({ length: 16 }, (_, index) => index);

export function SpecimenMosaicSection() {
  return (
    <section className={styles.section} aria-label="SDR specimen mosaic">
      <div className={styles.inner}>
        <div className={styles.topRow}>
          <div className={styles.glyphCircle} aria-hidden="true">
            <span className={styles.glyphDark} />
            <span className={styles.glyphMint} />
            <span className={styles.glyphPink} />
            <span className={styles.glyphGold} />
          </div>

          <article className={styles.barCard}>
            <div className={styles.cardRing} aria-hidden="true">
              <span className={styles.cardIndex}>1</span>
            </div>
            <div className={styles.cardCopy}>
              <span className={styles.cardRole}>(Developer)</span>
              <h3 className={styles.cardTitle}>Instant Access</h3>
              <p className={styles.cardBody}>
                Systems programming, data structures, and algorithms queried at terminal speed—right
                while you code.
              </p>
            </div>
          </article>

          <article className={styles.capsuleCard}>
            <div className={styles.capsuleMark} aria-hidden="true">
              <div className={styles.cardRing}>
                <span className={styles.cardIndex}>2.1</span>
              </div>
              <div className={styles.capsuleSquare} />
            </div>
            <div className={styles.cardCopy}>
              <span className={styles.cardRole}>(AI Agent)</span>
              <h3 className={styles.cardTitle}>Structured Context (MCP)</h3>
              <p className={styles.cardBody}>
                Injecting structured system design records eliminates guesswork—raising both
                generation speed and code quality.
              </p>
            </div>
          </article>
        </div>

        <div className={styles.discsRow}>
          <motion.div
            className={styles.precisionDial}
            whileHover={{ scale: 1.01 }}
            transition={{ type: "spring", stiffness: 220, damping: 24 }}
            aria-label="Precision dial for developer record access"
          >
            <div className={styles.dialInnerRing} aria-hidden="true" />
            {DIAL_NUMERALS.map((num, idx) => {
              const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
              const xPct = 50 + Math.cos(angleRad) * 44;
              const yPct = 50 + Math.sin(angleRad) * 44;
              return (
                <span
                  key={num}
                  className={styles.dialNum}
                  style={{ left: `${xPct.toFixed(2)}%`, top: `${yPct.toFixed(2)}%` }}
                  aria-hidden="true"
                >
                  {num}
                </span>
              );
            })}
            <span className={`${styles.orbitDot} ${styles.orbitDark}`} aria-hidden="true" />
            <span className={`${styles.orbitDot} ${styles.orbitMint}`} aria-hidden="true" />
            <span className={`${styles.orbitDot} ${styles.orbitGold}`} aria-hidden="true" />

            <div className={styles.dialCenter}>
              <span className={styles.dialCaption}>(Record)</span>
              <span className={styles.dialValue}>Dev</span>
            </div>
          </motion.div>

          <div
            className={styles.agentDisc}
            aria-label="System design record disc for AI agents in production"
          >
            <motion.div
              className={styles.discFace}
              whileHover={{ rotate: 12 }}
              transition={{ type: "spring", stiffness: 120, damping: 20 }}
            >
              <div className={styles.discHalftone} aria-hidden="true" />
              <div className={styles.discTypeWrap}>
                <span>RECORD A</span>
                <span>SYSTEM DESIGN</span>
                <span>ADDED STRUCTURE</span>
                <span>INCREASES SPEED</span>
                <span>AND CODE QUALITY</span>
                <span>FOR AI AGENTS</span>
                <span>IN PRODUCTION</span>
              </div>
              <div className={styles.discHub} aria-hidden="true">
                <div className={styles.discSpindle} />
              </div>
            </motion.div>
          </div>
        </div>

        <div className={styles.registrationRow}>
          <div className={styles.rulerPlate} aria-hidden="true">
            <div className={styles.checkerStrip}>
              {CHECKER_CELLS.map((cell) => (
                <span
                  key={cell}
                  className={cell % 2 === 0 ? styles.checkerDark : styles.checkerLight}
                />
              ))}
            </div>
            <div className={styles.rulerLabels}>
              <span>0.0</span>
              <span>0.5 · RATIO</span>
              <span>1.0</span>
            </div>
          </div>

          <div className={styles.swatchBar} aria-label="SDR risograph color swatches">
            {SWATCHES.map((swatch) => (
              <div
                key={swatch.hex}
                className={`${styles.swatch} ${swatch.lightInk ? styles.swatchLightInk : ""}`}
                style={{ background: swatch.color }}
              >
                <span>{swatch.hex}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
