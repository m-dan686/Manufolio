import { prefersReducedMotion } from "../animations/gsapConfig";

/**
 * Native browser smooth scrolling to section IDs without scroll hijacking.
 * @param {string} target
 */
export function scrollToSection(target) {
  if (typeof window === "undefined" || !target) return;

  const cleanId = typeof target === "string" ? target.replace(/^#/, "") : "";
  const element = document.getElementById(cleanId);

  if (!element) return;

  const behavior = prefersReducedMotion() ? "auto" : "smooth";
  const top = Math.max(0, element.getBoundingClientRect().top + window.scrollY - 80);

  if (typeof window.scrollTo === "function") {
    window.scrollTo({ top, behavior });
  } else if (typeof element.scrollIntoView === "function") {
    element.scrollIntoView({ behavior, block: "start" });
  }
}
