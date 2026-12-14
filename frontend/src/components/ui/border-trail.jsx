import React from "react";

/**
 * Restrained single-accent hover border animation (zero rainbow/neon glow).
 */
export function BorderTrail({ className = "", duration = 6, color = "var(--orange)" }) {
  return (
    <div
      className={`absolute inset-0 pointer-events-none rounded-[inherit] overflow-hidden opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-200 ${className}`}
      style={{
        padding: "1.5px",
        WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
        WebkitMaskComposite: "xor",
        maskComposite: "exclude",
      }}
      aria-hidden="true"
    >
      <div
        className="border-trail-ring"
        style={{
          "--trail-color": color,
          "--trail-duration": `${duration}s`,
        }}
      />
    </div>
  );
}
