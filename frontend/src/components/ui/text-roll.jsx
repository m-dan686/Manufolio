import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { TextPlugin } from "gsap/TextPlugin";

gsap.registerPlugin(TextPlugin);

const DEFAULT_ROLES = ["Software Engineer", "AI & Machine Learning Enthusiast"];

/**
 * Clean single-container typewriter cycling between roles without overlapping duplicate layers.
 * Falls back to static full role text when prefers-reduced-motion is active.
 */
export function RoleRotator({ roles = DEFAULT_ROLES, className = "" }) {
  const cleanRoles = Array.isArray(roles) && roles.length > 0 ? roles : DEFAULT_ROLES;
  const textRef = useRef(null);
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(mql.matches);
    mql.addEventListener?.("change", onChange);
    return () => mql.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    const el = textRef.current;
    if (!el || reducedMotion || cleanRoles.length <= 1) return undefined;

    const ctx = gsap.context(() => {
      const master = gsap.timeline({ repeat: -1 });
      cleanRoles.forEach((role) => {
        const typeTime = Math.min(1.4, Math.max(0.75, role.length * 0.042));
        master
          .to(el, { duration: typeTime, text: { value: role, delimiter: "" }, ease: "none" })
          .to({}, { duration: 1.9 })
          .to(el, { duration: 0.45, text: { value: "", delimiter: "", rtl: true }, ease: "power1.in" })
          .to({}, { duration: 0.18 });
      });
    }, el);

    return () => ctx.revert();
  }, [reducedMotion, cleanRoles]);

  if (reducedMotion || cleanRoles.length <= 1) {
    return (
      <span className={`inline-block leading-snug ${className}`}>
        {cleanRoles.join(" | ")}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center min-h-[2.4rem] md:min-h-[2.7rem] leading-snug ${className}`}>
      <span ref={textRef} aria-live="polite">
        {cleanRoles[0]}
      </span>
      <span className="role-caret" aria-hidden="true" />
    </span>
  );
}

export function TextRoll({ text, className = "" }) {
  const parts = String(text || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  return <RoleRotator roles={parts.length > 0 ? parts : DEFAULT_ROLES} className={className} />;
}
