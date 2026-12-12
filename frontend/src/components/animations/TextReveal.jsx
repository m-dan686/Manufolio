import React, { useRef, useEffect } from "react";
import { gsap, prefersReducedMotion } from "../../animations/gsapConfig";

/**
 * Word-level GSAP heading reveal triggered once via IntersectionObserver (zero ScrollTrigger overhead).
 */
export const TextReveal = ({
  children,
  text,
  className = "",
  as: Component = "div",
  delay = 0,
  stagger = 0.04,
  yOffset = 28,
  duration = 0.55,
  style
}) => {
  const containerRef = useRef(null);
  const contentText = text || (typeof children === "string" ? children : null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || prefersReducedMotion() || typeof IntersectionObserver === "undefined") return undefined;

    const words = el.querySelectorAll(".reveal-word");
    const target = words.length > 0 ? words : el;

    const ctx = gsap.context(() => {
      gsap.set(target, { y: yOffset, opacity: 0 });
    }, containerRef);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        gsap.to(target, {
          y: 0,
          opacity: 1,
          duration,
          delay,
          stagger: words.length > 0 ? stagger : 0,
          ease: "power3.out",
          clearProps: "transform,opacity"
        });
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.05 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      ctx.revert();
    };
  }, [contentText, delay, stagger, yOffset, duration]);

  if (!contentText) {
    return (
      <Component ref={containerRef} className={className} style={style}>
        {children}
      </Component>
    );
  }

  const words = contentText.split(" ");

  return (
    <Component
      ref={containerRef}
      className={`flex flex-wrap gap-x-[0.28em] gap-y-[0.08em] ${className}`}
      style={style}
    >
      {words.map((word, i) => (
        <span key={i} className="inline-block overflow-hidden py-0.5">
          <span className="reveal-word inline-block">{word}</span>
        </span>
      ))}
    </Component>
  );
};

export default TextReveal;
