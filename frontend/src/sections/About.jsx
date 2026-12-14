import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion, AnimatePresence } from "framer-motion";
import { FiX, FiMaximize2, FiAward, FiFileText } from "react-icons/fi";
import { IconCloud } from "../components/ui/interactive-icon-cloud";
import { Skiper31 } from "../components/ui/text-scroll-animation";
import { BorderTrail } from "../components/ui/border-trail";
import TextReveal from "../components/animations/TextReveal";
import { usePortfolio } from "../context/PortfolioContext";
import { resolveAssetUrl } from "../utils/formatting";

gsap.registerPlugin(ScrollTrigger);

const technologySlugs = [
  "python", "openjdk", "cplusplus", "javascript", "react",
  "html5", "css3", "tailwindcss", "nodedotjs", "express",
  "mysql", "git", "github", "vite"
];

const About = () => {
  const containerRef = useRef(null);
  const [selectedMedia, setSelectedMedia] = useState(null);
  const { about, education, settings } = usePortfolio();

  const {
    careerObjective = "",
    educationData: fallbackEducation = [],
    skillCategories = [],
    achievementsData = [],
    leadershipData = [],
    participationsData = []
  } = about || {};

  const publishedEducation =
    Array.isArray(education) && education.length > 0
      ? education.filter((e) => e.isPublished !== false)
      : fallbackEducation;

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!containerRef.current || prefersReducedMotion) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".journey-line",
        { scaleY: 0, transformOrigin: "top" },
        {
          scaleY: 1,
          ease: "none",
          scrollTrigger: {
            trigger: ".journey-section",
            start: "top 75%",
            end: "bottom 75%",
            scrub: 1,
          },
        }
      );

      gsap.fromTo(
        ".side-particle-field",
        { opacity: 0.1, y: -40 },
        {
          opacity: 0.4,
          y: 40,
          ease: "none",
          scrollTrigger: {
            trigger: ".about-main-container",
            start: "top 70%",
            end: ".skills-section",
            scrub: 1.5,
          },
        }
      );

      gsap.utils.toArray(".skill-cat-card").forEach((card, idx) => {
        gsap.fromTo(
          card,
          { y: 35, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            delay: idx * 0.08,
            ease: "power3.out",
            scrollTrigger: {
              trigger: card,
              start: "top 88%",
              toggleActions: "play none none reverse",
            },
          }
        );
      });

      gsap.fromTo(
        ".extended-icon-panel",
        { y: 50, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.85,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".skills-section",
            start: "top 80%",
            toggleActions: "play none none reverse",
          },
        }
      );

      gsap.utils.toArray(".timeline-item").forEach((item) => {
        gsap.fromTo(
          item,
          { y: 30, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.75,
            ease: "power3.out",
            scrollTrigger: {
              trigger: item,
              start: "top 85%",
              toggleActions: "play none none reverse",
            },
          }
        );
      });

      gsap.fromTo(
        ".achievement-card",
        { y: 40, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.75,
          stagger: 0.12,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".achievements-section",
            start: "top 82%",
            toggleActions: "play none none reverse",
          },
        }
      );

      gsap.utils.toArray(".leadership-card, .participation-card").forEach((card, idx) => {
        gsap.fromTo(
          card,
          { y: 36, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.7,
            delay: (idx % 4) * 0.08,
            ease: "power3.out",
            scrollTrigger: {
              trigger: card,
              start: "top 88%",
              toggleActions: "play none none reverse",
            },
          }
        );
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <section id="about" ref={containerRef} className="py-20 relative z-[1] about-main-container overflow-hidden">
      <div className="side-particle-field absolute right-0 top-0 bottom-10 w-80 pointer-events-none opacity-25 z-0" aria-hidden="true">
        <div
          className="w-full h-full"
          style={{
            background: "radial-gradient(ellipse at 70% 35%, rgba(31, 157, 85, 0.16), rgba(255, 122, 0, 0.10) 45%, transparent 72%)"
          }}
        />
      </div>

      <div className="container mx-auto px-6 relative z-10">
        <div className="mb-16">
          <div className="flex items-center gap-3 mb-2">
            <span
              className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
              style={{ backgroundColor: "var(--green-soft)", color: "var(--green)", border: "1px solid rgba(var(--green-rgb), 0.2)" }}
            >
              02 / ABOUT
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">ENGINEERING IDENTITY</span>
          </div>
          <TextReveal text={settings.ownerName || "Manu Anandan G"} as="h2" className="text-4xl md:text-5xl font-extrabold" style={{ color: "var(--text-primary)" }} />
        </div>

        {/* Career Objective with BorderTrail & Scroll-Scrubbed Skiper31 */}
        <div
          className="group mb-24 p-8 md:p-10 rounded-3xl relative overflow-hidden shadow-xl"
          style={{ backgroundColor: "var(--card-bg)", border: "2px solid var(--green)" }}
        >
          <BorderTrail color="var(--orange)" duration={6} />

          <div className="flex items-center gap-2 mb-4">
            <span className="w-3 h-3 rounded-full animate-pulse" style={{ backgroundColor: "var(--green)" }} />
            <span className="text-xs font-mono font-bold uppercase tracking-widest" style={{ color: "var(--green)" }}>
              CAREER OBJECTIVE
            </span>
          </div>

          <Skiper31
            text={careerObjective}
            className="text-base md:text-lg leading-relaxed font-medium"
            style={{ color: "var(--text-primary)" }}
          />
        </div>

        {/* Education Timeline */}
        <div className="journey-section mb-24">
          <div className="flex items-center gap-3 mb-8">
            <span
              className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
              style={{ backgroundColor: "var(--orange-soft)", color: "var(--orange)", border: "1px solid rgba(var(--orange-rgb), 0.2)" }}
            >
              ACADEMIC TIMELINE
            </span>
            <TextReveal text="Education" as="h2" className="text-3xl md:text-4xl font-extrabold" style={{ color: "var(--text-primary)" }} />
          </div>

          <div className="relative pl-6 sm:pl-10">
            <div
              className="journey-line absolute left-2.5 sm:left-4 top-2 bottom-2 w-0.5 rounded-full"
              style={{ background: "linear-gradient(to bottom, var(--green), var(--orange))", opacity: 0.4 }}
            />

            <div className="space-y-8">
              {publishedEducation.map((edu, idx) => (
                <div
                  key={edu.id || edu.num || idx}
                  className="timeline-item relative p-6 md:p-8 rounded-2xl shadow-md transition-all duration-300 hover:translate-x-2"
                  style={{ backgroundColor: "var(--card-bg)", border: "1.5px solid var(--card-border)" }}
                >
                  <div
                    className="absolute -left-[31px] sm:-left-[39px] top-8 w-5 h-5 rounded-full shadow-sm flex items-center justify-center"
                    style={{ backgroundColor: "var(--green)", border: "3px solid var(--bg-primary)" }}
                  />

                  <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
                    <span
                      className="text-xs font-mono font-extrabold px-2.5 py-1 rounded"
                      style={{ backgroundColor: "rgba(var(--green-rgb), 0.12)", color: "var(--green)" }}
                    >
                      {edu.academicYear || edu.period}
                    </span>
                    <span className="text-xs font-mono font-bold" style={{ color: "var(--orange)" }}>
                      INDEX / {edu.num || String(idx + 1).padStart(2, "0")}
                    </span>
                  </div>

                  <h3 className="text-xl md:text-2xl font-extrabold mb-1" style={{ color: "var(--text-primary)" }}>
                    {edu.degree}{edu.department ? ` — ${edu.department}` : ""}
                  </h3>

                  <p className="text-sm font-semibold mb-3" style={{ color: "var(--text-secondary)" }}>
                    {edu.institution}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-xs font-mono font-bold pt-2 border-t" style={{ borderColor: "var(--border-neutral)" }}>
                    {(edu.metrics || edu.cgpa) && (
                      <span className="px-3 py-1 rounded" style={{ backgroundColor: "var(--bg-secondary)", color: "var(--orange)" }}>
                        {edu.metrics || `CGPA: ${edu.cgpa}`}
                      </span>
                    )}
                    {(edu.achievements || edu.highlight) && (
                      <span className="text-[var(--text-muted)]">• {edu.achievements || edu.highlight}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Technical Arsenal & 3D Rotating IconCloud */}
        <div className="skills-section mb-24">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-10">
            <div>
              <span
                className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
                style={{ backgroundColor: "var(--green-soft)", color: "var(--green)", border: "1px solid rgba(var(--green-rgb), 0.2)" }}
              >
                TECHNICAL ARSENAL
              </span>
              <TextReveal text="Skills & Expertise" as="h2" className="text-3xl md:text-4xl font-extrabold mt-2" style={{ color: "var(--text-primary)" }} />
            </div>
            <p className="text-xs font-mono text-[var(--text-muted)] max-w-xs">
              Categorized core competencies spanning software engineering, full-stack web, and AI/ML.
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 space-y-5">
              {skillCategories.map((cat, idx) => (
                <div
                  key={idx}
                  className="skill-cat-card p-6 rounded-2xl shadow-md transition-all duration-300 hover:border-[var(--green)]"
                  style={{ backgroundColor: "var(--card-bg)", border: "1.5px solid var(--card-border)" }}
                >
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="text-xs font-mono font-bold uppercase tracking-wider" style={{ color: "var(--orange)" }}>
                      // {cat.category}
                    </h3>
                    <span className="text-[0.65rem] font-mono text-[var(--text-muted)]">
                      {String(idx + 1).padStart(2, "0")} / {String(skillCategories.length).padStart(2, "0")}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {(cat.skills || []).map((s, i) => (
                      <span
                        key={i}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold transition-transform hover:scale-105 cursor-pointer"
                        style={{
                          backgroundColor: "rgba(var(--green-rgb), 0.12)",
                          color: "var(--green)",
                          border: "1px solid rgba(var(--green-rgb), 0.22)"
                        }}
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-5">
              <div
                className="extended-icon-panel sticky top-24 h-full p-7 rounded-3xl shadow-xl flex flex-col justify-between overflow-hidden relative border-2"
                style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--green)" }}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-mono font-bold uppercase tracking-widest" style={{ color: "var(--orange)" }}>
                      INTERACTIVE ECOSYSTEM
                    </span>
                    <span className="w-2.5 h-2.5 rounded-full bg-[var(--green)] animate-ping" />
                  </div>
                  <p className="text-xs leading-relaxed font-mono mb-4" style={{ color: "var(--text-secondary)" }}>
                    Drag or interact with the 3D spatial technology cloud powering core architectures.
                  </p>
                </div>

                <div className="flex items-center justify-center my-auto min-h-[280px]">
                  <IconCloud iconSlugs={technologySlugs} />
                </div>

                <div
                  className="pt-4 border-t flex items-center justify-between text-[0.65rem] font-mono"
                  style={{ borderColor: "var(--border-neutral)", color: "var(--text-muted)" }}
                >
                  <span>3D SPATIAL MAPPING</span>
                  <span className="text-[var(--green)]">FULL STACK &amp; AI/ML</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Key Achievements */}
        <div className="achievements-section mb-24 max-w-5xl mx-auto">
          <div className="text-center mb-10">
            <span
              className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
              style={{ backgroundColor: "var(--orange-soft)", color: "var(--orange)", border: "1px solid rgba(var(--orange-rgb), 0.2)" }}
            >
              HONORS &amp; MERIT
            </span>
            <TextReveal text="Key Achievements" as="h2" className="text-3xl md:text-4xl font-extrabold mt-2 justify-center" style={{ color: "var(--text-primary)" }} />
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {achievementsData.map((item, i) => (
              <div
                key={i}
                className="achievement-card group relative overflow-hidden p-6 rounded-2xl shadow-md transition-all duration-300 hover:-translate-y-1.5"
                style={{ backgroundColor: "var(--card-bg)", border: "1.5px solid var(--card-border)" }}
              >
                <BorderTrail color={i % 2 === 0 ? "var(--green)" : "var(--orange)"} duration={5} />
                <div className="flex justify-between items-center mb-3">
                  <span
                    className="text-[0.7rem] font-mono font-bold uppercase px-2.5 py-1 rounded"
                    style={{
                      backgroundColor: i % 2 === 0 ? "var(--green-soft)" : "var(--orange-soft)",
                      color: i % 2 === 0 ? "var(--green)" : "var(--orange)"
                    }}
                  >
                    {item.badge}
                  </span>
                  <span className="text-xs font-mono text-[var(--text-muted)]">0{i + 1}</span>
                </div>
                <h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Leadership & Responsibilities */}
        <div className="leadership-section mb-24 max-w-5xl mx-auto">
          <div className="mb-10">
            <span
              className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
              style={{ backgroundColor: "var(--green-soft)", color: "var(--green)", border: "1px solid rgba(var(--green-rgb), 0.2)" }}
            >
              ORGANIZATIONAL ROLES
            </span>
            <TextReveal text="Leadership & Responsibilities" as="h2" className="text-3xl md:text-4xl font-extrabold mt-2" style={{ color: "var(--text-primary)" }} />
          </div>

          <div className="flex flex-col gap-10">
            {leadershipData.map((lead, idx) => (
              <div
                key={idx}
                className="leadership-card group relative overflow-hidden w-full p-6 md:p-8 rounded-3xl shadow-xl"
                style={{
                  backgroundColor: "var(--card-bg)",
                  border: lead.image ? (idx === 0 ? "2px solid var(--orange)" : "2px solid var(--green)") : "1.5px solid var(--card-border)"
                }}
              >
                <BorderTrail color={idx === 0 ? "var(--orange)" : "var(--green)"} duration={6} />

                {lead.image ? (
                  <div className="grid md:grid-cols-12 gap-8 items-center">
                    <div className="md:col-span-5 flex justify-center">
                      <div
                        className="inline-flex flex-col max-w-full rounded-2xl overflow-hidden relative group/img cursor-pointer border shadow-md"
                        onClick={() =>
                          setSelectedMedia({
                            title: lead.role,
                            subtitle: lead.organization,
                            quote: lead.quote,
                            src: resolveAssetUrl(lead.image)
                          })
                        }
                        style={{
                          backgroundColor: "var(--bg-secondary)",
                          borderColor: "var(--card-border)"
                        }}
                      >
                        <div className="overflow-hidden">
                          <img
                            src={resolveAssetUrl(lead.image)}
                            alt={lead.role}
                            loading="lazy"
                            className="block max-h-[420px] w-auto max-w-full object-contain transition-transform duration-500 group-hover/img:scale-[1.03]"
                          />
                        </div>
                        <div
                          className="px-4 py-2.5 border-t flex justify-between items-center"
                          style={{
                            borderColor: "var(--border-neutral)",
                            backgroundColor: "var(--card-bg)"
                          }}
                        >
                          <span className="text-[0.68rem] font-mono font-bold uppercase tracking-widest flex items-center gap-1.5 text-[var(--text-primary)] group-hover/img:text-[var(--orange)] transition-colors">
                            <FiMaximize2 /> Expand Image
                          </span>
                          <span
                            className="text-[0.65rem] font-mono px-2 py-0.5 rounded"
                            style={{
                              backgroundColor: "var(--bg-secondary)",
                              color: "var(--text-secondary)"
                            }}
                          >
                            {lead.badge || "Role Image"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="md:col-span-7 space-y-4">
                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <span
                          className="text-xs font-mono font-bold px-3 py-1 rounded uppercase tracking-wider"
                          style={{
                            backgroundColor: idx === 0 ? "var(--orange-soft)" : "var(--green-soft)",
                            color: idx === 0 ? "var(--orange)" : "var(--green)"
                          }}
                        >
                          {lead.period}
                        </span>
                        {lead.badge && (
                          <span
                            className="text-[0.7rem] font-mono font-bold uppercase px-3 py-1 rounded flex items-center gap-1.5"
                            style={{
                              backgroundColor: "var(--green-soft)",
                              color: "var(--green)",
                              border: "1px solid rgba(var(--green-rgb), 0.2)"
                            }}
                          >
                            <FiAward className="text-xs" /> {lead.badge}
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="text-2xl md:text-3xl font-extrabold" style={{ color: "var(--text-primary)" }}>
                          {lead.role}
                        </h3>
                        <p className="text-xs md:text-sm font-mono font-semibold mt-1" style={{ color: "var(--text-muted)" }}>
                          {lead.organization}
                        </p>
                      </div>

                      {lead.quote && (
                        <blockquote
                          className="p-4 rounded-xl italic text-xs md:text-sm font-semibold border-l-4 leading-relaxed"
                          style={{
                            backgroundColor: "var(--bg-secondary)",
                            borderColor: idx === 0 ? "var(--orange)" : "var(--green)",
                            color: "var(--text-primary)"
                          }}
                        >
                          "{lead.quote}"
                        </blockquote>
                      )}

                      <ul className="space-y-2 pl-4 list-disc text-xs md:text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                        {(lead.points || []).map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>

                      {lead.tagline && (
                        <div
                          className="pt-3 border-t text-xs font-mono font-bold"
                          style={{
                            borderColor: "var(--border-neutral)",
                            color: idx === 0 ? "var(--orange)" : "var(--green)"
                          }}
                        >
                          {lead.tagline}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <h3 className="text-2xl font-extrabold" style={{ color: "var(--text-primary)" }}>
                      {lead.role}
                    </h3>
                    <p className="text-xs font-mono text-[var(--text-muted)]">{lead.organization}</p>
                    <ul className="space-y-2 pl-4 list-disc text-sm" style={{ color: "var(--text-secondary)" }}>
                      {(lead.points || []).map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Participations & Hackathons */}
        <div className="participations-section max-w-5xl mx-auto">
          <div className="text-center mb-10">
            <span
              className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
              style={{ backgroundColor: "var(--orange-soft)", color: "var(--orange)", border: "1px solid rgba(var(--orange-rgb), 0.2)" }}
            >
              EVENT ARCHIVE
            </span>
            <TextReveal text="Participations & Hackathons" as="h2" className="text-3xl md:text-4xl font-extrabold mt-2 justify-center" style={{ color: "var(--text-primary)" }} />
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {participationsData.map((event, idx) => (
              <div
                key={idx}
                className="participation-card group relative overflow-hidden p-5 rounded-2xl shadow-md transition-all duration-300 hover:-translate-y-1.5 flex flex-col justify-between"
                style={{ backgroundColor: "var(--card-bg)", border: "1.5px solid var(--card-border)" }}
              >
                <BorderTrail color={idx % 2 === 0 ? "var(--orange)" : "var(--green)"} duration={5} />

                <div>
                  <div
                    className="w-full aspect-[4/3] rounded-xl overflow-hidden mb-4 relative cursor-pointer border bg-black/40 flex items-center justify-center"
                    onClick={() =>
                      setSelectedMedia({
                        title: event.event,
                        subtitle: `${event.institution} • ${event.date}`,
                        quote: event.details,
                        src: resolveAssetUrl(event.certificate)
                      })
                    }
                    style={{ borderColor: "var(--card-border)" }}
                  >
                    <img
                      src={resolveAssetUrl(event.certificate)}
                      alt={event.event}
                      loading="lazy"
                      className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="flex justify-between items-center mb-2">
                    <span
                      className="text-[0.65rem] font-mono font-extrabold uppercase px-2 py-0.5 rounded"
                      style={{ backgroundColor: "var(--green-soft)", color: "var(--green)", border: "1px solid rgba(var(--green-rgb), 0.2)" }}
                    >
                      {event.role}
                    </span>
                    <span className="text-[0.65rem] font-mono text-[var(--text-muted)]">{event.date}</span>
                  </div>

                  <h3 className="text-base font-bold mb-1 line-clamp-2" style={{ color: "var(--text-primary)" }}>
                    {event.event}
                  </h3>
                  <p className="text-xs font-semibold mb-1" style={{ color: "var(--orange)" }}>
                    {event.institution}
                  </p>
                  <p className="text-[0.65rem] font-mono mb-3" style={{ color: "var(--text-muted)" }}>
                    {event.org}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedMedia({
                      title: event.event,
                      subtitle: `${event.institution} • ${event.date}`,
                      quote: event.details,
                      src: resolveAssetUrl(event.certificate)
                    })
                  }
                  className="w-full py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-all hover:scale-[1.02] cursor-pointer border-none"
                  style={{ backgroundColor: "var(--green-solid)" }}
                >
                  <FiFileText /> View Certificate
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {selectedMedia && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
            onClick={() => setSelectedMedia(null)}
            role="dialog"
            aria-modal="true"
            aria-label={selectedMedia.title}
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl w-full bg-[#0b0b0b] border-2 border-orange-500/40 rounded-3xl overflow-hidden shadow-2xl p-4 md:p-6"
            >
              <button
                type="button"
                onClick={() => setSelectedMedia(null)}
                className="absolute top-6 right-6 z-10 p-2.5 bg-black/75 hover:bg-black text-white rounded-full transition-colors border border-white/20 cursor-pointer"
                aria-label="Close modal"
              >
                <FiX className="text-xl" />
              </button>

              <div className="rounded-2xl overflow-hidden border border-white/10 max-h-[75vh] flex items-center justify-center bg-black">
                <img
                  src={selectedMedia.src}
                  alt={selectedMedia.title}
                  className="w-full h-auto max-h-[73vh] object-contain"
                />
              </div>

              <div className="mt-4 text-center space-y-1">
                <h3 className="text-lg font-bold text-white">{selectedMedia.title}</h3>
                <p className="text-xs font-mono text-orange-400">{selectedMedia.subtitle}</p>
                {selectedMedia.quote && <p className="text-xs text-white/75 italic pt-1">"{selectedMedia.quote}"</p>}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

export default About;
