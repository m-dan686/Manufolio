import React, { useEffect, useState } from "react";
import {
  motion,
  MotionConfig,
  useScroll,
  useTransform,
  useSpring,
  useMotionValue,
  useReducedMotion,
  AnimatePresence
} from "framer-motion";
import BackgroundGrid from "./BackgroundGrid";
import BackgroundOrbits from "./BackgroundOrbits";
import FloatingParticles from "./FloatingParticles";
import FloatingShapes from "./FloatingShapes";
import SectionAmbientMotion from "./SectionAmbientMotion";
import ProgrammingLogoBackground from "./ProgrammingLogoBackground";
import "../../styles/background.css";

const ManufolioBackground = () => {
  const shouldReduceMotion = useReducedMotion();
  const [pageHidden, setPageHidden] = useState(() => (typeof document !== "undefined" ? document.hidden : false));

  const { scrollYProgress } = useScroll();
  const greenRawY = useTransform(scrollYProgress, [0, 1], [0, -180]);
  const orangeRawY = useTransform(scrollYProgress, [0, 1], [0, 210]);

  const smoothGreenY = useSpring(greenRawY, { stiffness: 40, damping: 20, mass: 1 });
  const smoothOrangeY = useSpring(orangeRawY, { stiffness: 40, damping: 20, mass: 1 });

  const mouseX = useMotionValue(0);
  const greenMouseX = useSpring(useTransform(mouseX, [-0.5, 0.5], [-28, 28]), { stiffness: 50, damping: 22 });
  const orangeMouseX = useSpring(useTransform(mouseX, [-0.5, 0.5], [24, -24]), { stiffness: 50, damping: 22 });

  useEffect(() => {
    const onVisibilityChange = () => {
      setPageHidden(document.hidden);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    if (shouldReduceMotion || pageHidden) return undefined;
    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
    if (isMobile) return undefined;

    const handleMouseMove = (e) => {
      mouseX.set(e.clientX / window.innerWidth - 0.5);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [mouseX, shouldReduceMotion, pageHidden]);

  const pauseMotion = Boolean(shouldReduceMotion || pageHidden);

  return (
    <MotionConfig reducedMotion={pauseMotion ? "always" : "user"}>
      <AnimatePresence>
        <div className={`manufolio-background ${pageHidden ? "is-paused" : ""}`} aria-hidden="true">
          <BackgroundGrid />
          <ProgrammingLogoBackground />

          <motion.div
            className="ambient-orb ambient-orb-green"
            style={{
              x: pauseMotion ? 0 : greenMouseX,
              y: pauseMotion ? 0 : smoothGreenY
            }}
            animate={pauseMotion ? {} : { scale: [1, 1.05, 0.97, 1] }}
            transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          />

          <motion.div
            className="ambient-orb ambient-orb-orange"
            style={{
              x: pauseMotion ? 0 : orangeMouseX,
              y: pauseMotion ? 0 : smoothOrangeY
            }}
            animate={pauseMotion ? {} : { scale: [1, 0.96, 1.04, 1] }}
            transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          />

          <BackgroundOrbits />
          <FloatingParticles />
          <FloatingShapes />
          <SectionAmbientMotion />
        </div>
      </AnimatePresence>
    </MotionConfig>
  );
};

export default ManufolioBackground;
