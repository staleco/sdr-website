import { createFileRoute } from "@tanstack/react-router";
import { MotionConfig } from "motion/react";
import { HeroSection } from "../components/home/HeroSection";
import { IndexSection } from "../components/home/IndexSection";
import { ManifestoSection } from "../components/home/ManifestoSection";
import { ShowcaseSection } from "../components/home/ShowcaseSection";
import { SpecimenMosaicSection } from "../components/home/SpecimenMosaicSection";
import styles from "./index.module.css";

export const Route = createFileRoute("/")({
  component: MarketingHomePage,
});

export function MarketingHomePage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className={styles.page}>
        <HeroSection />
        <ShowcaseSection />
        <SpecimenMosaicSection />
        <ManifestoSection />
        <IndexSection />
      </div>
    </MotionConfig>
  );
}
