import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function Skiper31({ text = "", className = "", style }) {
  const containerRef = useRef(null);
  const words = String(text).split(" ").filter(Boolean);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const el = containerRef.current;
    if (!el || prefersReducedMotion) return undefined;

    const ctx = gsap.context(() => {
      const wordSpans = el.querySelectorAll(".scroll-word");
      if (wordSpans.length === 0) return;

      gsap.set(wordSpans, { opacity: 0.2, color: "var(--text-primary)" });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: "top 85%",
          end: "bottom 55%",
          scrub: 1,
        }
      });

      tl.to(wordSpans, {
        opacity: 1,
        color: "var(--orange)",
        stagger: 0.05,
      }).to(
        wordSpans,
        {
          color: "var(--text-primary)",
          stagger: 0.05,
        },
        0.2
      );
    }, containerRef);

    return () => ctx.revert();
  }, [text]);

  return (
    <p ref={containerRef} className={className} style={style}>
      {words.map((word, idx) => (
        <span key={idx} className="scroll-word inline-block mr-1.5 transition-colors duration-300">
          {word}
        </span>
      ))}
    </p>
  );
}
