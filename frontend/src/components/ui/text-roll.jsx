import React from "react";

export function TextRoll({ text, className = "" }) {
  return (
    <span className={`group inline-flex flex-wrap overflow-hidden relative leading-snug ${className}`}>
      {String(text || "").split(" ").map((word, wIdx) => (
        <span key={wIdx} className="inline-flex mr-[0.28em]">
          {word.split("").map((char, cIdx) => {
            const delay = Math.min((wIdx * 4 + cIdx) * 12, 320);
            return (
              <span
                key={cIdx}
                className="relative inline-block transition-transform duration-300 group-hover:-translate-y-full"
                style={{ transitionDelay: `${delay}ms` }}
              >
                <span>{char}</span>
                <span
                  className="absolute left-0 top-full"
                  style={{ color: "var(--green)" }}
                  aria-hidden="true"
                >
                  {char}
                </span>
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}
