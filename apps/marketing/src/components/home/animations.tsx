import { useGSAP } from "@gsap/react";
import type { SpecimenProps } from "@staleco/sdr-components/marketing";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion } from "motion/react";
import { useRef } from "react";

gsap.registerPlugin(ScrollTrigger);

export function useHomeReveals() {
  const hero = useRef<HTMLElement>(null);
  const manifesto = useRef<HTMLElement>(null);

  useGSAP(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const reveal = { opacity: 0, stagger: 0.08, clearProps: "transform,opacity" };
    if (hero.current) {
      gsap.from(hero.current.querySelectorAll("[data-hero-reveal]"), {
        ...reveal,
        y: 18,
        duration: 0.72,
        ease: "power3.out",
      });
    }
    if (manifesto.current) {
      gsap.from(manifesto.current.querySelectorAll("[data-manifesto-line]"), {
        ...reveal,
        y: 22,
        duration: 0.7,
        ease: "power2.out",
        scrollTrigger: { trigger: manifesto.current, start: "top 82%", once: true },
      });
    }
  });

  return { hero, manifesto };
}

export function AnimatedPlate(props: SpecimenProps) {
  return (
    <motion.div
      {...props}
      whileHover={{ y: -6, rotate: -0.6 }}
      transition={{ type: "spring", stiffness: 280, damping: 24 }}
    />
  );
}

export function AnimatedDial(props: SpecimenProps) {
  return (
    <motion.div
      {...props}
      whileHover={{ scale: 1.01 }}
      transition={{ type: "spring", stiffness: 220, damping: 24 }}
    />
  );
}

export function AnimatedDisc(props: SpecimenProps) {
  return (
    <motion.div
      {...props}
      whileHover={{ rotate: 12 }}
      transition={{ type: "spring", stiffness: 120, damping: 20 }}
    />
  );
}
