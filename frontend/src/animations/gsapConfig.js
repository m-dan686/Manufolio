import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function prefersReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function isMobileViewport() {
  if (typeof window === "undefined") return false;
  return window.innerWidth < 768;
}

/**
 * Observes a container or child targets using IntersectionObserver (zero ScrollTrigger overhead)
 * and animates them once with GPU-only transform + opacity via GSAP.
 */
export function observeRevealGroup(container, selector, options = {}) {
  if (!container || prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
    return () => {};
  }

  const {
    y = 24,
    duration = 0.55,
    stagger = 0.07,
    ease = "power3.out",
    rootMargin = "0px 0px -8% 0px",
    threshold = 0.08
  } = options;

  const targets = Array.from(container.querySelectorAll(selector));
  if (targets.length === 0) return () => {};

  gsap.set(targets, { opacity: 0, y });

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((e) => e.isIntersecting).map((e) => e.target);
      if (visible.length === 0) return;

      visible.forEach((el) => observer.unobserve(el));

      gsap.to(visible, {
        opacity: 1,
        y: 0,
        duration,
        stagger,
        ease,
        clearProps: "transform,opacity"
      });
    },
    { rootMargin, threshold }
  );

  targets.forEach((el) => observer.observe(el));

  return () => {
    observer.disconnect();
    gsap.killTweensOf(targets);
  };
}

/**
 * Tracks whether a DOM element is visible in the viewport AND the browser tab is active.
 * Automatically pauses continuous decorative animations when off-screen or hidden.
 */
export function subscribeElementAndPageActivity(element, onActiveChange) {
  if (typeof window === "undefined" || !element) {
    onActiveChange(false);
    return () => {};
  }

  let inView = true;
  let pageVisible = typeof document !== "undefined" ? !document.hidden : true;

  const notify = () => {
    onActiveChange(inView && pageVisible && !prefersReducedMotion());
  };

  let observer = null;
  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(
      ([entry]) => {
        inView = Boolean(entry?.isIntersecting);
        notify();
      },
      { threshold: 0.01 }
    );
    observer.observe(element);
  }

  const handleVisibility = () => {
    pageVisible = !document.hidden;
    notify();
  };

  document.addEventListener("visibilitychange", handleVisibility);
  notify();

  return () => {
    document.removeEventListener("visibilitychange", handleVisibility);
    if (observer) observer.disconnect();
  };
}

export { gsap, ScrollTrigger };
