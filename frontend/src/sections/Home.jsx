import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  FiDownload,
  FiArrowRight,
  FiGithub,
  FiLinkedin,
  FiTwitter,
  FiInstagram,
  FiGlobe,
  FiPhone,
  FiMail
} from "react-icons/fi";
import { RoleRotator } from "../components/ui/text-roll";
import { InfiniteSlider } from "../components/ui/infinite-slider";
import { scrollToSection } from "../utils/smoothScroll";
import { usePortfolio } from "../context/PortfolioContext";
import { resolveAssetUrl } from "../utils/formatting";
import { triggerResourceDownload } from "../services/fileService";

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
  const { settings, projects, certificates, activeResume } = usePortfolio();
  const containerRef = useRef(null);

  const visibleProjects = (projects || []).filter((p) => p.isPublished !== false);
  const visibleCertificates = (certificates || []).filter((c) => c.isPublished !== false);
  const socialLinks = settings.socialLinks || [];
  const ownerName = settings.ownerName || "Manu Anandan G";
  const rolesList =
    Array.isArray(settings.roles) && settings.roles.length > 0
      ? settings.roles
      : ["Software Engineer", "AI & Machine Learning Enthusiast"];

  const resumeHref = activeResume?.fileUrl
    ? resolveAssetUrl(activeResume.fileUrl)
    : resolveAssetUrl(settings.resumePath || "files/Manu Anandan G - Resume.pdf");

  const handleResumeDownload = (e) => {
    if (activeResume?.fileId) {
      e.preventDefault();
      triggerResourceDownload({
        fileId: activeResume.fileId,
        filePath: activeResume.fileUrl || activeResume.filePath,
        name: activeResume.fileName || "Manu Anandan G - Resume.pdf",
        title: activeResume.title || "Resume"
      }).catch(() => {});
    }
  };

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!containerRef.current || prefersReducedMotion) return undefined;

    const ctx = gsap.context(() => {
      const heroTl = gsap.timeline({ defaults: { ease: "power4.out" } });

      heroTl
        .fromTo(
          ".hero-badge",
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.55 }
        )
        .fromTo(
          ".hero-name-line",
          { y: 65, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.85 },
          "-=0.25"
        )
        .fromTo(
          ".hero-role",
          { y: 24, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65 },
          "-=0.4"
        )
        .fromTo(
          ".hero-desc",
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65 },
          "-=0.35"
        )
        .fromTo(
          ".hero-meta",
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.55, stagger: 0.08 },
          "-=0.3"
        )
        .fromTo(
          ".hero-cta",
          { y: 16, opacity: 0, scale: 0.96 },
          { y: 0, opacity: 1, scale: 1, stagger: 0.1, duration: 0.55 },
          "-=0.3"
        )
        .fromTo(
          ".hero-image-wrapper",
          { scale: 0.88, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.85, ease: "power3.out" },
          "-=0.65"
        )
        .fromTo(
          ".orbit-ring-orange, .orbit-ring-green",
          { scale: 0.72, opacity: 0 },
          { scale: 1, opacity: 1, stagger: 0.1, duration: 0.7 },
          "-=0.6"
        )
        .fromTo(
          ".orbiting-stat",
          { scale: 0, opacity: 0 },
          { scale: 1, opacity: 1, stagger: 0.12, duration: 0.55, ease: "back.out(1.6)" },
          "-=0.35"
        );

      gsap.to(".orbit-ring-green", {
        rotation: 16,
        yPercent: -8,
        ease: "none",
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top top",
          end: "bottom top",
          scrub: 2,
        },
      });

      gsap.to(".orbit-ring-orange", {
        rotation: -12,
        yPercent: -5,
        ease: "none",
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top top",
          end: "bottom top",
          scrub: 1.5,
        },
      });

      gsap.to(".hero-image-wrapper", {
        yPercent: -5,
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
        duration: 18,
        repeat: -1,
        ease: "linear",
      });

      gsap.to(".orbiting-certificates", {
        motionPath: {
          path: "#orbitPathCerts",
          align: "#orbitPathCerts",
          alignOrigin: [0.5, 0.5],
        },
        duration: 24,
        repeat: -1,
        ease: "linear",
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  const handleImageClick = (e) => {
    const ripple = document.createElement("span");
    ripple.className = "absolute inset-0 rounded-full animate-ripple pointer-events-none";
    e.currentTarget.appendChild(ripple);
    setTimeout(() => ripple.remove(), 750);
  };

  return (
    <section id="home" ref={containerRef} className="relative min-h-[92vh] flex flex-col justify-between overflow-hidden">
      <div className="container mx-auto px-6 grid lg:grid-cols-12 gap-10 xl:gap-12 items-center relative z-10 my-auto py-14 lg:py-16">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className="hero-badge text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
              style={{
                backgroundColor: "var(--green-soft)",
                color: "var(--green)",
                border: "1px solid rgba(var(--green-rgb), 0.28)"
              }}
            >
              {settings.heroBadge || "01 / B.TECH IT — THIRD YEAR"}
            </span>
            <span className="hero-badge text-xs font-mono text-[var(--text-muted)] uppercase">
              {settings.location || "COIMBATORE, INDIA"}
            </span>
          </div>

          <h1
            className="hero-name font-extrabold sm:whitespace-nowrap overflow-hidden"
            style={{ color: "var(--text-primary)" }}
          >
            <span className="hero-name-line inline-block transform-gpu will-change-transform">
              {ownerName}
            </span>
          </h1>

          <h2 className="hero-role text-xl md:text-2xl font-bold" style={{ color: "var(--orange)" }}>
            <RoleRotator roles={rolesList} />
          </h2>

          <p className="hero-desc text-base leading-relaxed max-w-xl" style={{ color: "var(--text-secondary)" }}>
            {settings.heroSummary}
          </p>

          <div className="flex flex-wrap items-center gap-3 hero-meta pt-1">
            {settings.phone && (
              <a
                href={`tel:${settings.phone}`}
                className="inline-flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-lg border transition-colors hover:border-[var(--green)] hover:text-[var(--green)] whitespace-nowrap"
                style={{
                  backgroundColor: "var(--card-bg)",
                  borderColor: "var(--border-neutral)",
                  color: "var(--text-secondary)"
                }}
              >
                <FiPhone className="text-[var(--green)]" />
                <span>{settings.phone}</span>
              </a>
            )}
            {settings.email && (
              <a
                href={`mailto:${settings.email}`}
                className="inline-flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-lg border transition-colors hover:border-[var(--orange)] hover:text-[var(--orange)] whitespace-nowrap max-w-full truncate"
                style={{
                  backgroundColor: "var(--card-bg)",
                  borderColor: "var(--border-neutral)",
                  color: "var(--text-secondary)"
                }}
              >
                <FiMail className="text-[var(--orange)] flex-shrink-0" />
                <span className="truncate">{settings.email}</span>
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-3">
            <button
              type="button"
              onClick={() => scrollToSection("#projects")}
              className="hero-cta cursor-pointer border-none inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-bold text-[#0B0D0C] transition-transform duration-200 hover:-translate-y-0.5"
              style={{ backgroundColor: "var(--orange-solid)" }}
            >
              View Projects <FiArrowRight />
            </button>
            <a
              href={resumeHref}
              onClick={handleResumeDownload}
              target="_blank"
              rel="noopener noreferrer"
              className="hero-cta inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-bold border-2 transition-transform duration-200 hover:-translate-y-0.5"
              style={{ borderColor: "var(--green)", color: "var(--green)" }}
            >
              Download Resume <FiDownload />
            </a>
          </div>

          <div className="flex items-center gap-4 pt-2 hero-meta">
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

        {/* Right Column: Enlarged Circular Profile Photo + Scaled Orbital Rings */}
        <div className="lg:col-span-5 relative flex justify-center items-center h-[340px] sm:h-[430px] lg:h-[480px] xl:h-[520px]">
          <div className="orbit-ring-orange absolute w-[268px] h-[268px] sm:w-[330px] sm:h-[330px] lg:w-[378px] lg:h-[378px] xl:w-[412px] xl:h-[412px] rounded-full pointer-events-none" />
          <div className="orbit-ring-green absolute w-[326px] h-[326px] sm:w-[410px] sm:h-[410px] lg:w-[462px] lg:h-[462px] xl:w-[500px] xl:h-[500px] rounded-full pointer-events-none" />

          <button
            type="button"
            onClick={handleImageClick}
            aria-label={`${ownerName} profile photo interaction`}
            className="hero-image-wrapper relative w-[230px] h-[230px] sm:w-[280px] sm:h-[280px] md:w-[300px] md:h-[300px] lg:w-[330px] lg:h-[330px] xl:w-[360px] xl:h-[360px] rounded-full overflow-hidden shadow-lg cursor-pointer bg-transparent p-0"
            style={{ border: "4px solid var(--green)" }}
          >
            <img
              src={resolveAssetUrl(settings.profileImage || "files/portfolio_images/photo2.webp")}
              alt={ownerName}
              width={360}
              height={360}
              loading="eager"
              className="w-full h-full object-cover object-top"
            />
          </button>

          <svg
            className="absolute w-[336px] h-[336px] sm:w-[430px] sm:h-[430px] lg:w-[480px] lg:h-[480px] xl:w-[520px] xl:h-[520px] pointer-events-none"
            viewBox="0 0 560 560"
            aria-hidden="true"
          >
            <path id="orbitPathProjects" d="M 280,75 A 205,205 0 1,1 279.9,75" fill="none" stroke="none" />
            <path id="orbitPathCerts" d="M 280,32 A 248,248 0 1,1 279.9,32" fill="none" stroke="none" />
            <circle cx="280" cy="280" r="205" fill="none" stroke="rgba(242, 140, 40, 0.22)" strokeWidth="1" strokeDasharray="4 8" />
            <circle cx="280" cy="280" r="248" fill="none" stroke="rgba(21, 150, 92, 0.22)" strokeWidth="1" strokeDasharray="6 10" />
          </svg>

          <button
            type="button"
            onClick={() => scrollToSection("#projects")}
            className="orbiting-projects orbiting-stat absolute px-3.5 py-2 rounded-xl text-center shadow-md cursor-pointer transition-transform hover:scale-110 z-20 pointer-events-auto"
            style={{ backgroundColor: "var(--card-bg)", border: "1.5px solid var(--orange)" }}
          >
            <span className="text-sm font-extrabold font-mono" style={{ color: "var(--orange)" }}>
              {visibleProjects.length}
            </span>
            <span className="block text-[0.6rem] font-mono font-bold uppercase tracking-wider" style={{ color: "var(--text-primary)" }}>
              Projects
            </span>
          </button>

          <button
            type="button"
            onClick={() => scrollToSection("#certifications")}
            className="orbiting-certificates orbiting-stat absolute px-3.5 py-2 rounded-xl text-center shadow-md cursor-pointer transition-transform hover:scale-110 z-20 pointer-events-auto"
            style={{ backgroundColor: "var(--card-bg)", border: "1.5px solid var(--green)" }}
          >
            <span className="text-sm font-extrabold font-mono" style={{ color: "var(--green)" }}>
              {visibleCertificates.length}+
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
