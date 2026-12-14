import React, { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";

const FloatingParticles = () => {
  const shouldReduceMotion = useReducedMotion();

  const particles = useMemo(() => {
    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
    const count = isMobile ? 10 : 20;
    const colorPalette = [
      "rgba(21, 150, 92, 0.28)",
      "rgba(242, 140, 40, 0.24)",
      "rgba(126, 137, 129, 0.22)"
    ];

    return Array.from({ length: count }, (_, i) => ({
      id: i,
      size: 3 + (i % 3) * 1.5,
      top: `${(i * 37) % 92 + 4}%`,
      left: `${(i * 53) % 92 + 4}%`,
      color: colorPalette[i % colorPalette.length],
      randomX: ((i % 2 === 0 ? 1 : -1) * (20 + (i % 4) * 10)),
      randomY: ((i % 3 === 0 ? -1 : 1) * (18 + (i % 5) * 8)),
      duration: 12 + (i % 5) * 2,
      delay: (i % 4) * 1.1
    }));
  }, []);

  if (shouldReduceMotion) return null;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
      {particles.map((p) => (
        <motion.span
          key={p.id}
          className="absolute rounded-full"
          style={{
            width: p.size,
            height: p.size,
            top: p.top,
            left: p.left,
            backgroundColor: p.color
          }}
          animate={{
            x: [0, p.randomX, 0],
            y: [0, p.randomY, 0],
            opacity: [0.35, 0.75, 0.35]
          }}
          transition={{
            duration: p.duration,
            repeat: Infinity,
            delay: p.delay,
            ease: "easeInOut"
          }}
        />
      ))}
    </div>
  );
};

export default FloatingParticles;
