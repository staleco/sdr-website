import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import styles from "./ManifestoSection.module.css";

gsap.registerPlugin(ScrollTrigger);

export function ManifestoSection() {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        return;
      }
      gsap.from("[data-manifesto-line]", {
        y: 22,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: "power2.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 82%",
          once: true,
        },
      });
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} className={styles.section} aria-label="Editorial manifesto">
      <div className={styles.beamWash} aria-hidden="true" />

      <div className={styles.inner}>
        <p className={styles.line} data-manifesto-line="">
          <span>SDR</span>
          <span className={styles.hairlineDash} aria-hidden="true" />
          <span>BRINGS</span>
          <span>THE</span>
          <span>DISCIPLINE</span>
        </p>
        <p className={styles.line} data-manifesto-line="">
          <span>OF</span>
          <span>ARCHITECTURE</span>
          <span>DECISION</span>
          <span>RECORDS</span>
        </p>
        <p className={styles.line} data-manifesto-line="">
          <span>LIVE</span>
          <span>INTO</span>
          <span>YOUR</span>
          <span>EDITOR,</span>
          <span>GIVING</span>
        </p>
        <p className={styles.line} data-manifesto-line="">
          <span>HUMANS</span>
          <span>CLARITY</span>
          <span>AND</span>
          <span>AI</span>
          <span>AGENTS</span>
        </p>
        <p className={styles.line} data-manifesto-line="">
          <span>STRUCTURED</span>
          <svg className={styles.globeEmblem} viewBox="0 0 110 68" fill="none" aria-hidden="true">
            <ellipse cx="55" cy="34" rx="52" ry="31" stroke="currentColor" strokeWidth="1" />
            <ellipse cx="55" cy="34" rx="34" ry="31" stroke="currentColor" strokeWidth="1" />
            <ellipse cx="55" cy="34" rx="16" ry="31" stroke="currentColor" strokeWidth="1" />
            <line x1="3" y1="34" x2="107" y2="34" stroke="currentColor" strokeWidth="1" />
            <line x1="12" y1="18" x2="98" y2="18" stroke="currentColor" strokeWidth="0.9" />
            <line x1="12" y1="50" x2="98" y2="50" stroke="currentColor" strokeWidth="0.9" />
          </svg>
          <span>CODE.</span>
        </p>
      </div>
    </section>
  );
}
