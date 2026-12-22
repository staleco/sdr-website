import favicon from "@staleco/sdr-style/brand-mark.svg";
import { useMediaQuery } from "../use-media-query";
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

function SpecimenCards() {
  const compact = useMediaQuery("(max-width: 1023px)");
  return (
    <div className={styles.topRow}>
      <div className={styles.glyphCircle} aria-hidden="true">
        <img src={favicon} alt="" />
      </div>

      <article className={styles.barCard}>
        <div className={styles.cardRing}>
          <img className={styles.cardRingArt} src={mosaicCardRing} alt="" aria-hidden="true" />
          <span className={styles.cardIndex}>1</span>
        </div>
        <div className={styles.cardCopy}>
          <span className={styles.cardRole}>{compact ? "(DEVELOPERS)" : "(Developer)"}</span>
          <h3 className={styles.cardTitle}>{compact && "1.1 "}Why a Heap?</h3>
          <p className={styles.cardBody}>
            {compact
              ? "Frequent inserts and dispatches favor a binary heap for a priority queue."
              : "Compare arrays and heaps for a priority queue. See why frequent inserts and dispatches favor a binary heap."}
          </p>
        </div>
      </article>

      <article className={styles.capsuleCard}>
        <div className={styles.capsuleMark} aria-hidden="true">
          <div className={styles.cardRing}>
            <img className={styles.cardRingArt} src={mosaicCardRing} alt="" aria-hidden="true" />
            <span className={styles.cardIndex}>2.1</span>
          </div>
          <div className={styles.capsuleSquare} />
        </div>
        <div className={styles.cardCopy}>
          <span className={styles.cardRole}>{compact ? "(AI AGENTS)" : "(AI Agent)"}</span>
          <h3 className={styles.cardTitle}>{compact && "2.1 "}When to Reconsider</h3>
          <p className={styles.cardBody}>
            {compact
              ? "Ask your agent to flag frequent cancellations. They may change the design."
              : "Give your agent the workload, assumptions, and trade-offs. Frequent cancellations may call for a different design."}
          </p>
        </div>
      </article>
    </div>
  );
}

export function SpecimenMosaicSection({ Dial = "div", Disc = "div" }: SpecimenMosaicSectionProps) {
  return (
    <section className={styles.section} aria-label="SDR specimen mosaic" data-sdr-artwork="">
      <div className={styles.inner}>
        <SpecimenCards />
        <div className={styles.discsRow}>
          <Dial
            className={styles.precisionDial}
            aria-label="Precision dial for developer record access"
          >
            <img className={styles.dialRingArt} src={mosaicDialRing} alt="" aria-hidden="true" />
            {DIAL_NUMERALS.map((num, idx) => {
              const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
              const xPct = 50 + Math.cos(angleRad) * 45;
              const yPct = 50 + Math.sin(angleRad) * 45;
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

          <div className={styles.agentDisc}>
            <Disc className={styles.discFace}>
              <img className={styles.discHalftone} src={mosaicHalftone} alt="" aria-hidden="true" />
              <div className={styles.discTypeWrap}>
                <span>
                  RECORD A<br />
                  DESIGN DECISION
                  <br />
                  PROBLEM
                </span>
                <span>
                  CONSTRAINTS
                  <br />
                  ALTERNATIVES
                  <br />
                  EVIDENCE
                  <br />
                  TRADE-OFFS
                </span>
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
