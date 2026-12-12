import React, { useEffect, useRef, useState } from "react";

export function InfiniteSlider({ children, speed = 40, reverse = false, className = "" }) {
  const containerRef = useRef(null);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className={`w-full overflow-hidden relative flex py-3 group ${className}`}>
      <div
        className="flex gap-8 items-center whitespace-nowrap min-w-full group-hover:[animation-play-state:paused]"
        style={{
          animation: `slide-infinite ${speed}s linear infinite`,
          animationDirection: reverse ? "reverse" : "normal",
          animationPlayState: isVisible ? "running" : "paused"
        }}
      >
        {children}
        {children}
      </div>
      <style>{`
        @keyframes slide-infinite {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @media (prefers-reduced-motion: reduce) {
          .group > div {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
