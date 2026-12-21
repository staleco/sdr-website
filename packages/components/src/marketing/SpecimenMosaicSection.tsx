import styles from "./SpecimenMosaicSection.module.css";
import type { SpecimenElement } from "./SpecimenProps";
import mosaicCardRing from "./assets/mosaic-card-ring.svg";
import mosaicCheckerRuler from "./assets/mosaic-checker-ruler.svg";
import mosaicDialRing from "./assets/mosaic-dial-ring.svg";
import mosaicDiscHub from "./assets/mosaic-disc-hub.svg";
import mosaicDotDark from "./assets/mosaic-dot-dark.svg";
import mosaicDotGold from "./assets/mosaic-dot-gold.svg";
import mosaicDotMint from "./assets/mosaic-dot-mint.svg";
import mosaicHalftone from "./assets/mosaic-halftone.svg";

const DIAL_NUMERALS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

const SWATCHES = [
  { hex: "8CD4B0", color: "var(--sdr-mint)", lightInk: false },
  { hex: "E3A0C3", color: "var(--sdr-pink)", lightInk: false },
  { hex: "CC953E", color: "var(--sdr-gold)", lightInk: false },
  { hex: "1F6B4B", color: "var(--sdr-mint-ink)", lightInk: true },
  { hex: "8F3A67", color: "var(--sdr-rose-ink)", lightInk: true },
] as const;

export interface SpecimenMosaicSectionProps {
  readonly Dial?: SpecimenElement;
  readonly Disc?: SpecimenElement;
}

export function SpecimenMosaicSection({ Dial = "div", Disc = "div" }: SpecimenMosaicSectionProps) {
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
            <div className={styles.cardRing}>
              <img className={styles.cardRingArt} src={mosaicCardRing} alt="" aria-hidden="true" />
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
                <img
                  className={styles.cardRingArt}
                  src={mosaicCardRing}
                  alt=""
                  aria-hidden="true"
                />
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
          <Dial
            className={styles.precisionDial}
            aria-label="Precision dial for developer record access"
          >
            <img className={styles.dialRingArt} src={mosaicDialRing} alt="" aria-hidden="true" />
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
            <img
              className={`${styles.orbitDot} ${styles.orbitDark}`}
              src={mosaicDotDark}
              alt=""
              aria-hidden="true"
            />
            <img
              className={`${styles.orbitDot} ${styles.orbitMint}`}
              src={mosaicDotMint}
              alt=""
              aria-hidden="true"
            />
            <img
              className={`${styles.orbitDot} ${styles.orbitGold}`}
              src={mosaicDotGold}
              alt=""
              aria-hidden="true"
            />

            <div className={styles.dialCenter}>
              <span className={styles.dialCaption}>(Record)</span>
              <span className={styles.dialValue}>Dev</span>
            </div>
          </Dial>

          <div
            className={styles.agentDisc}
            aria-label="System design record disc for AI agents in production"
          >
            <Disc className={styles.discFace}>
              <img className={styles.discHalftone} src={mosaicHalftone} alt="" aria-hidden="true" />
              <div className={styles.discTypeWrap}>
                <span>RECORD A</span>
                <span>SYSTEM DESIGN</span>
                <span>ADDED STRUCTURE</span>
                <span>INCREASES SPEED</span>
                <span>AND CODE QUALITY</span>
                <span>FOR AI AGENTS</span>
                <span>IN PRODUCTION</span>
              </div>
              <img className={styles.discHub} src={mosaicDiscHub} alt="" aria-hidden="true" />
            </Disc>
          </div>
        </div>

        <div className={styles.registrationRow}>
          <div className={styles.rulerPlate} aria-hidden="true">
            <img
              className={styles.checkerRuler}
              src={mosaicCheckerRuler}
              alt=""
              aria-hidden="true"
            />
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
