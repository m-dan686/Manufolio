import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FaTwitter, FaInstagram, FaGithub, FaLinkedin, FaGlobe } from "react-icons/fa";
import { usePortfolio } from "../../context/PortfolioContext";

gsap.registerPlugin(ScrollTrigger);

function getSocialIcon(name) {
  const lower = String(name || "").toLowerCase();
  if (lower.includes("github")) return <FaGithub />;
  if (lower.includes("linkedin")) return <FaLinkedin />;
  if (lower.includes("twitter") || lower === "x" || lower.includes("x /")) return <FaTwitter />;
  if (lower.includes("instagram")) return <FaInstagram />;
  return <FaGlobe />;
}

const Footer = () => {
  const { settings, externalLinks } = usePortfolio();
  const baseSocials = settings.socialLinks || [];
  const publishedProfileLinks = (externalLinks || []).filter(
    (l) =>
      l.isPublished !== false &&
      !l.relatedProjectId &&
      ["LinkedIn", "Personal website", "GitHub repositories"].includes(l.category)
  );

  const seenUrls = new Set();
  const socials = [...baseSocials, ...publishedProfileLinks]
    .map((item) => ({
      name: item.name || item.title,
      url: item.url
    }))
    .filter((item) => {
      if (!item.url || seenUrls.has(item.url)) return false;
      seenUrls.add(item.url);
      return true;
    });
  const footerRef = useRef(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!footerRef.current || prefersReducedMotion) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".footer-item",
        { y: 30, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          stagger: 0.1,
          duration: 0.8,
          ease: "power3.out",
          scrollTrigger: {
            trigger: footerRef.current,
            start: "top 95%",
            toggleActions: "play none none reverse",
          },
        }
      );
    }, footerRef);

    return () => ctx.revert();
  }, []);

  return (
    <footer
      ref={footerRef}
      className="py-14 border-t transition-colors duration-300 relative z-10 block w-full"
      style={{ borderColor: "var(--border-neutral)", backgroundColor: "var(--bg-secondary)" }}
    >
      <div className="container mx-auto px-6 flex flex-col items-center gap-6">
        <div className="footer-item text-center">
          <h3 className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--green)" }}>
            {settings.ownerName}
          </h3>
          <p className="text-xs font-mono mt-1" style={{ color: "var(--text-secondary)" }}>
            {settings.roleTitle}
          </p>
        </div>

        <div className="footer-item flex items-center gap-6 my-2">
          {socials.map((link) => (
            <a
              key={link.name}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xl transition-all duration-200 hover:text-[var(--green)] hover:-translate-y-1"
              style={{ color: "var(--text-secondary)" }}
              aria-label={link.name}
              title={link.name}
            >
              {getSocialIcon(link.name)}
            </a>
          ))}
        </div>

        <div className="footer-item flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-xs font-mono" style={{ color: "var(--text-muted)" }}>
          <span>© {new Date().getFullYear()} {String(settings.brandName || "MANUFOLIO").toUpperCase()}. All rights reserved.</span>
          <span className="hidden sm:inline">•</span>
          <Link
            to="/admin"
            className="hover:text-[var(--green)] transition-colors duration-200 underline decoration-dotted"
          >
            Admin Demo Console
          </Link>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
