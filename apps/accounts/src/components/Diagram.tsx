import { ThemeArtwork } from "@staleco/sdr-components";
import cubeDark from "../assets/cube-dark.svg";
import cubeLight from "../assets/cube-light.svg";
import smallDark from "../assets/cube-small-dark.svg";
import smallLight from "../assets/cube-small-light.svg";
import ringsDark from "../assets/rings-dark.svg";
import ringsLight from "../assets/rings-light.svg";
import styles from "./Diagram.module.css";

export function Diagram({ rings = false }: { rings?: boolean }) {
  return (
    <div className={styles.plate} aria-hidden="true">
      <div className={rings ? styles.rings : styles.cube}>
        <div className={styles.drawing}>
          <span className={styles.large}>
            <ThemeArtwork
              darkSrc={rings ? ringsDark : cubeDark}
              lightSrc={rings ? ringsLight : cubeLight}
            />
          </span>
          {!rings && (
            <span className={styles.small}>
              <ThemeArtwork darkSrc={smallDark} lightSrc={smallLight} />
            </span>
          )}
          <span className={styles.first}>A / {rings ? "Outer" : "Vertex"}</span>
          <span className={styles.second}>B / {rings ? "Middle" : "Edge"}</span>
          <span className={styles.third}>C / {rings ? "Inner" : "Face"}</span>
        </div>
        <div className={styles.legend}>
          <span>{rings ? "Fig. 02  /  Concentric rings" : "Fig. 01  /  Isometric projection"}</span>
          <span>{rings ? "Radii    ·    22 : 42 : 60" : "30°    ·    1 : 1 : 1"}</span>
        </div>
      </div>
    </div>
  );
}
