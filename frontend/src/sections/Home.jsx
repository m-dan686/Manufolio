import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FiDownload, FiArrowRight, FiGithub, FiLinkedin, FiTwitter, FiInstagram, FiGlobe } from "react-icons/fi";
import { TextRoll } from "../components/ui/text-roll";
import { InfiniteSlider } from "../components/ui/infinite-slider";
import { scrollToSection } from "../utils/smoothScroll";
import { usePortfolio } from "../context/PortfolioContext";
import { resolveAssetUrl } from "../utils/formatting";

gsap.registerPlugin(MotionPathPlugin, ScrollTrigger);

const techStack = [
  "Python", "Java", "C++", "React.js", "JavaScript",
  "Node.js", "Express", "MySQL", "Tailwind CSS", "Vite",
  "Git", "GitHub", "AI", "Machine Learning", "Data Science"
];

function getSocialIcon(name) {
  const lower = String(name || "").toLowerCase();
  if (lower.includes("github")) return <FiGithub />;
  if (lower.includes("linkedin")) return <FiLinkedin />;
  if (lower.includes("twitter") || lower === "x" || lower.includes("x /")) return <FiTwitter />;
  if (lower.includes("instagram")) return <FiInstagram />;
  return <FiGlobe />;
}

const Home = () => {
  const { settings, projects, certificates } = usePortfolio();
  const containerRef = useRef(null);

  const socialLinks = settings.socialLinks || [];
  const ownerName = settings.ownerName || "Manu Anandan G";
  const nameWords = ownerName.split(" ");
  const roleTitle = settings.roleTitle || "Software Engineer | AI & Machine Learning Enthusiast";

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!containerRef.current) return undefined;

    const ctx = gsap.context(() => {
      if (!prefersReducedMotion) {
        const heroTl = gsap.timeline({ defaults: { ease: "power4.out" } });

        heroTl
          .fromTo(
            ".hero-badge",
            { y: 25, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.6 }
          )
          .fromTo(
            ".hero-name-word",
            { y: 85, opacity: 0, rotateX: -20 },
            { y: 0, opacity: 1, rotateX: 0, stagger: 0.08, duration: 0.95 },
            "-=0.3"
          )
          .fromTo(
            ".hero-role",
            { y: 35, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.75 },
            "-=0.4"
          )
          .fromTo(
            ".hero-desc",
            { y: 25, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.75 },
            "-=0.35"
          )
          .fromTo(
            ".hero-meta",
            { y: 20, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.6, stagger: 0.1 },
            "-=0.3"
          )
          .fromTo(
            ".hero-cta",
            { y: 20, opacity: 0, scale: 0.95 },
            { y: 0, opacity: 1, scale: 1, stagger: 0.12, duration: 0.6 },
            "-=0.3"
          )
          .fromTo(
            ".hero-image-wrapper",
            { scale: 0.82, opacity: 0 },
            { scale: 1, opacity: 1, duration: 1, ease: "power3.out" },
            "-=0.7"
          )
          .fromTo(
            ".orbit-ring-orange",
            { scale: 0.5, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.8 },
            "-=0.7"
          )
          .fromTo(
            ".orbit-ring-green",
            { scale: 0.5, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.8 },
            "-=0.6"
          )
          .fromTo(
            ".orbiting-stat",
            { scale: 0, opacity: 0 },
            { scale: 1, opacity: 1, stagger: 0.15, duration: 0.6, ease: "back.out(1.7)" },
            "-=0.4"
          );

        gsap.to(".orbit-ring-green", {
          rotation: 18,
          yPercent: -10,
          ease: "none",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top top",
            end: "bottom top",
            scrub: 2,
          },
        });

        gsap.to(".orbit-ring-orange", {
          rotation: -14,
          yPercent: -6,
          ease: "none",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top top",
            end: "bottom top",
            scrub: 1.5,
          },
        });

        gsap.to(".hero-image-wrapper", {
          yPercent: -6,
          scale: 1.02,
          ease: "none",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top top",
            end: "bottom top",
            scrub: 1.5,
          },
        });

        gsap.to(".orbiting-projects", {
          motionPath: {
            path: "#orbitPathProjects",
            align: "#orbitPathProjects",
            alignOrigin: [0.5, 0.5],
          },
          duration: 16,
          repeat: -1,
          ease: "linear",
        });

        gsap.to(".orbiting-certificates", {
          motionPath: {
            path: "#orbitPathCerts",
            align: "#orbitPathCerts",
            alignOrigin: [0.5, 0.5],
          },
          duration: 22,
          repeat: -1,
          ease: "linear",
        });
      }
    }, containerRef);

    return () => ctx.revert();
  }, []);

  const handleImageClick = (e) => {
    const ripple = document.createElement("span");
    ripple.className = "absolute inset-0 rounded-full animate-ripple pointer-events-none";
    e.currentTarget.appendChild(ripple);
    setTimeout(() => ripple.remove(), 800);
  };

  return (
    <section id="home" ref={containerRef} className="relative min-h-[94vh] flex flex-col justify-between overflow-hidden">
      <div className="container mx-auto px-6 grid lg:grid-cols-2 gap-12 items-center relative z-10 my-auto py-16">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className="hero-badge text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
              style={{
                backgroundColor: "var(--green-soft)",
                color: "var(--green)",
                border: "1px solid rgba(var(--green-rgb), 0.25)"
              }}
            >
              {settings.heroBadge || "01 / B.TECH IT — THIRD YEAR"}
            </span>
            <span className="hero-badge text-xs font-mono text-[var(--text-muted)] uppercase">
              {settings.location || "COIMBATORE, INDIA"}
            </span>
          </div>

          <h1
            className="text-5xl md:text-6xl lg:text-7xl font-extrabold leading-tight tracking-tight flex flex-wrap gap-x-[0.25em]"
            style={{ color: "var(--text-primary)" }}
          >
            {nameWords.map((word, i) => (
              <span key={`${word}-${i}`} className="inline-block overflow-hidden py-1">
                <span className="hero-name-word inline-block transform-gpu will-change-transform">
                  {word}
                </span>
              </span>
            ))}
          </h1>

          <h2 className="hero-role text-xl md:text-2xl font-bold" style={{ color: "var(--orange)" }}>
            <TextRoll text={roleTitle} />
          </h2>

          <p className="hero-desc text-base leading-relaxed max-w-lg" style={{ color: "var(--text-secondary)" }}>
            {settings.heroSummary}
          </p>

          <div className="flex flex-wrap items-center gap-3 hero-meta pt-1">
            <span
              className="text-xs font-mono px-2.5 py-1 rounded border whitespace-nowrap max-w-full truncate"
              style={{ borderColor: "var(--border-neutral)", color: "var(--text-secondary)" }}
            >
              PHONE: {settings.phone}
            </span>
            <span
              className="text-xs font-mono px-2.5 py-1 rounded border whitespace-nowrap max-w-full truncate"
              style={{ borderColor: "var(--border-neutral)", color: "var(--text-secondary)" }}
            >
              EMAIL: {settings.email}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-4">
            <button
              type="button"
              onClick={() => scrollToSection("#projects")}
              className="hero-cta cursor-pointer border-none inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-bold text-[#0B0C10] transition-all duration-250 hover:shadow-lg hover:-translate-y-0.5"
              style={{ backgroundColor: "#FF8A1F" }}
            >
              View Projects <FiArrowRight />
            </button>
            <a
              href={resolveAssetUrl(settings.resumePath || "files/Manu Anandan G - Resume.pdf")}
              target="_blank"
              rel="noopener noreferrer"
              className="hero-cta inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-bold border-2 transition-all duration-250 hover:shadow-lg hover:-translate-y-0.5"
              style={{ borderColor: "var(--green)", color: "var(--green)" }}
            >
              Download Resume <FiDownload />
            </a>
          </div>

          <div className="flex items-center gap-4 pt-3 hero-meta">
            <span className="text-xs font-mono text-[var(--text-muted)]">CONNECT:</span>
            {socialLinks.map((social) => (
              <a
                key={social.name}
                href={social.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-base text-[var(--text-secondary)] hover:text-[var(--orange)] transition-colors duration-200"
                aria-label={social.name}
                title={social.name}
              >
                {getSocialIcon(social.name)}
              </a>
            ))}
          </div>
        </div>

        <div className="relative flex justify-center items-center h-[380px] sm:h-[440px] lg:h-[500px]">
          <div className="orbit-ring-orange absolute w-[220px] h-[220px] sm:w-[280px] sm:h-[280px] rounded-full pointer-events-none" />
          <div className="orbit-ring-green absolute w-[320px] h-[320px] sm:w-[420px] sm:h-[420px] rounded-full pointer-events-none" />

          <button
            type="button"
            onClick={handleImageClick}
            aria-label={`${ownerName} portrait ripple interaction`}
            className="hero-image-wrapper relative w-52 h-52 sm:w-56 sm:h-56 lg:w-64 lg:h-64 rounded-full overflow-hidden shadow-xl cursor-pointer bg-transparent p-0"
            style={{ border: "4px solid var(--green)" }}
          >
            <img
              src={resolveAssetUrl(settings.profileImage || "files/portfolio_images/photo2.webp")}
              alt={ownerName}
              width={256}
              height={256}
              loading="eager"
              className="w-full h-full object-cover"
            />
          </button>

          <svg className="absolute w-[320px] h-[320px] sm:w-[460px] sm:h-[460px] lg:w-[500px] lg:h-[500px] pointer-events-none" viewBox="0 0 500 500" aria-hidden="true">
            <path id="orbitPathProjects" d="M 250,90 A 160,160 0 1,1 249.9,90" fill="none" stroke="none" />
            <path id="orbitPathCerts" d="M 250,45 A 205,205 0 1,1 249.9,45" fill="none" stroke="none" />
            <circle cx="250" cy="250" r="160" fill="none" stroke="rgba(255, 122, 0, 0.18)" strokeWidth="1" strokeDasharray="4 8" />
            <circle cx="250" cy="250" r="205" fill="none" stroke="rgba(31, 157, 85, 0.18)" strokeWidth="1" strokeDasharray="6 10" />
          </svg>

          <button
            type="button"
            onClick={() => scrollToSection("#projects")}
            className="orbiting-projects orbiting-stat absolute px-4 py-2.5 rounded-xl text-center shadow-lg cursor-pointer transition-transform hover:scale-110 z-20 pointer-events-auto"
            style={{ backgroundColor: "var(--card-bg)", border: "1.5px solid var(--orange)" }}
          >
            <span className="text-sm font-extrabold font-mono" style={{ color: "var(--orange)" }}>
              {projects.length}
            </span>
            <span className="block text-[0.6rem] font-mono font-bold uppercase tracking-wider" style={{ color: "var(--text-primary)" }}>
              Projects
            </span>
          </button>

          <button
            type="button"
            onClick={() => scrollToSection("#certifications")}
            className="orbiting-certificates orbiting-stat absolute px-4 py-2.5 rounded-xl text-center shadow-lg cursor-pointer transition-transform hover:scale-110 z-20 pointer-events-auto"
            style={{ backgroundColor: "var(--card-bg)", border: "1.5px solid var(--green)" }}
          >
            <span className="text-sm font-extrabold font-mono" style={{ color: "var(--green)" }}>
              {certificates.length}+
            </span>
            <span className="block text-[0.6rem] font-mono font-bold uppercase tracking-wider" style={{ color: "var(--text-primary)" }}>
              Certificates
            </span>
          </button>
        </div>
      </div>

      <div
        className="w-full py-3 relative z-10"
        style={{ borderTop: "1px solid var(--border-neutral)", borderBottom: "1px solid var(--border-neutral)" }}
      >
        <InfiniteSlider speed={40} className="text-xs font-mono font-bold uppercase tracking-widest">
          {techStack.map((tech, i) => (
            <span
              key={i}
              className="mx-6 flex items-center gap-2 whitespace-nowrap"
              style={{ color: i % 2 === 0 ? "var(--green)" : "var(--orange)" }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full inline-block"
                style={{ backgroundColor: i % 2 === 0 ? "var(--green)" : "var(--orange)" }}
              />
              {tech}
            </span>
          ))}
        </InfiniteSlider>
      </div>
    </section>
  );
};

export default Home;
