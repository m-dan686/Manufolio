import React, { useRef, useEffect, useMemo } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  FaReact,
  FaJs,
  FaJava,
  FaPython,
  FaGitAlt,
  FaGithub,
  FaHtml5,
  FaCss3Alt,
  FaNodeJs
} from "react-icons/fa";
import {
  SiSpringboot,
  SiMysql,
  SiTailwindcss,
  SiVite,
  SiMongodb,
  SiExpress
} from "react-icons/si";

gsap.registerPlugin(ScrollTrigger);

const LOGO_COMPONENTS = [
  FaReact,
  FaJs,
  FaJava,
  FaPython,
  SiSpringboot,
  SiMysql,
  FaGitAlt,
  FaGithub,
  FaHtml5,
  FaCss3Alt,
  SiTailwindcss,
  FaNodeJs,
  SiVite,
  SiMongodb,
  SiExpress
];

const ProgrammingLogoBackground = () => {
  const containerRef = useRef(null);

  const logoInstances = useMemo(() => {
    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
    const count = isMobile ? 12 : 24;

    return Array.from({ length: count }, (_, i) => {
      const IconComponent = LOGO_COMPONENTS[i % LOGO_COMPONENTS.length];
      const toneClass =
        i % 3 === 0
          ? "text-[var(--green)]"
          : i % 3 === 1
          ? "text-[var(--orange)]"
          : "text-[var(--text-muted)]";

      return {
        id: i,
        IconComponent,
        toneClass,
        size: 24 + (i % 4) * 5,
        top: `${((i * 41) % 88) + 6}%`,
        left: `${((i * 67) % 86) + 7}%`,
      };
    });
  }, []);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!containerRef.current) return undefined;

    const ctx = gsap.context(() => {
      const logoEls = containerRef.current.querySelectorAll(".bg-logo-item");

      logoEls.forEach((el, index) => {
        gsap.set(el, {
          scale: 0.75 + (index % 3) * 0.12,
          rotation: ((index % 5) - 2) * 8,
          opacity: 0.14 + (index % 3) * 0.04
        });

        if (!prefersReducedMotion) {
          gsap.to(el, {
            x: (index % 2 === 0 ? 1 : -1) * (35 + (index % 4) * 12),
            y: (index % 3 === 0 ? -1 : 1) * (30 + (index % 3) * 14),
            rotation: `+=${index % 2 === 0 ? 18 : -18}`,
            duration: 14 + (index % 5) * 3,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
            delay: (index % 4) * 0.8
          });
        }
      });

      if (!prefersReducedMotion) {
        gsap.to(logoEls, {
          yPercent: (i) => (i % 2 === 0 ? -14 : -24),
          ease: "none",
          scrollTrigger: {
            trigger: document.body,
            start: "top top",
            end: "bottom bottom",
            scrub: 1.5
          }
        });
      }
    }, containerRef);

    return () => ctx.revert();
  }, [logoInstances]);

  return (
    <div
      ref={containerRef}
      className="programming-logo-background fixed inset-0 overflow-hidden pointer-events-none z-0"
      aria-hidden="true"
    >
      {logoInstances.map(({ id, IconComponent, toneClass, size, top, left }) => (
        <div
          key={id}
          className={`bg-logo-item absolute transform-gpu will-change-transform ${toneClass}`}
          style={{ top, left, fontSize: `${size}px` }}
        >
          <IconComponent />
        </div>
      ))}
    </div>
  );
};

export default ProgrammingLogoBackground;
