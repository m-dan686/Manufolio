import React, { memo, useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FiGithub, FiArrowUpRight } from "react-icons/fi";
import ResolvedImage from "./ResolvedImage";
import ProjectScreenshotPlaceholder from "./ProjectScreenshotPlaceholder";
import { BorderTrail } from "./ui/border-trail";

gsap.registerPlugin(ScrollTrigger);

function ProjectCard({ project, index = 0, onOpen }) {
  const cardRef = useRef(null);
  const mediaRef = useRef(null);

  const technologies = project.technologies || project.tech || [];
  const hasImage = Boolean(project.image || project.imageFileId) && project.imageStatus !== "placeholder";
  const isPlaceholderProject = project.projectStatus === "placeholder";

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!cardRef.current || prefersReducedMotion) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        cardRef.current,
        { opacity: 0, y: 45 },
        {
          opacity: 1,
          y: 0,
          duration: 0.75,
          ease: "power3.out",
          scrollTrigger: {
            trigger: cardRef.current,
            start: "top 88%",
            toggleActions: "play none none reverse"
          }
        }
      );

      if (mediaRef.current) {
        gsap.fromTo(
          mediaRef.current,
          { yPercent: -8 },
          {
            yPercent: 8,
            ease: "none",
            scrollTrigger: {
              trigger: cardRef.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 1.2
            }
          }
        );
      }
    }, cardRef);

    return () => ctx.revert();
  }, []);

  return (
    <article
      ref={cardRef}
      className="project-card group relative overflow-hidden rounded-2xl cursor-pointer bg-[var(--card-bg)] border-2 border-[var(--card-border)] hover:border-[var(--orange)] shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 flex flex-col justify-between select-none"
      onClick={() => onOpen(project)}
    >
      <BorderTrail color={index % 2 === 0 ? "var(--orange)" : "var(--green)"} duration={5} />

      <div>
        <div className="relative w-full aspect-video overflow-hidden border-b rounded-t-2xl" style={{ borderColor: "var(--border-neutral)" }}>
          <div ref={mediaRef} className="w-full h-[116%] -mt-[8%] will-change-transform">
            {hasImage ? (
              <ResolvedImage
                src={project.image}
                fileId={project.imageFileId}
                alt={project.title}
                loading="lazy"
                width={640}
                height={360}
                className="w-full h-full object-cover scale-[1.03] group-hover:scale-110 transition-transform duration-700 ease-out"
              />
            ) : (
              <ProjectScreenshotPlaceholder project={project} />
            )}
          </div>

          <div className="absolute top-3 left-3 flex items-center gap-2">
            <span className="px-2.5 py-1 rounded text-[0.65rem] font-mono font-bold bg-black/60 backdrop-blur-sm text-white border border-white/10">
              #{String(index + 1).padStart(2, "0")}
            </span>
            <span
              className="px-2 py-0.5 rounded text-[0.62rem] font-mono font-bold uppercase"
              style={{
                backgroundColor: isPlaceholderProject ? "#C24E00" : "#157F42",
                color: "#ffffff"
              }}
            >
              {isPlaceholderProject ? "Pending" : "Active"}
            </span>
          </div>
        </div>

        <div className="p-6 pb-4">
          {project.category && (
            <span
              className="inline-block text-[0.65rem] font-mono font-bold uppercase tracking-wider mb-2"
              style={{ color: "var(--orange)" }}
            >
              {project.category}
            </span>
          )}

          <h3
            className="text-xl font-bold mb-2 group-hover:text-[var(--orange)] transition-colors duration-200"
            style={{ color: "var(--text-primary)" }}
          >
            {project.title}
          </h3>

          <p className="text-xs leading-relaxed mb-4 line-clamp-3" style={{ color: "var(--text-secondary)" }}>
            {project.shortDescription || project.description}
          </p>

          <div className="flex flex-wrap gap-1.5">
            {technologies.length > 0 ? (
              technologies.map((tech) => (
                <span
                  key={tech}
                  className="px-2.5 py-1 text-[0.68rem] font-mono font-bold rounded"
                  style={{ backgroundColor: "rgba(var(--green-rgb), 0.12)", color: "var(--green)" }}
                >
                  {tech}
                </span>
              ))
            ) : (
              <span
                className="px-2.5 py-1 text-[0.68rem] font-mono rounded"
                style={{ backgroundColor: "var(--bg-secondary)", color: "var(--text-muted)" }}
              >
                Stack details pending repository publication
              </span>
            )}
          </div>
        </div>
      </div>

      <div
        className="px-6 py-4 border-t flex items-center justify-between gap-2"
        style={{ borderColor: "var(--border-neutral)" }}
      >
        {project.githubUrl ? (
          <a
            href={project.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Open ${project.title} on GitHub`}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono font-bold rounded-lg border transition-colors hover:border-[var(--green)] hover:text-[var(--green)]"
            style={{ borderColor: "var(--border-neutral)", color: "var(--text-primary)" }}
          >
            <FiGithub /> GitHub
          </a>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpen(project);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold font-mono rounded-lg text-white border-none cursor-pointer transition-all duration-200 group-hover:scale-105"
          style={{ backgroundColor: "var(--green-solid)" }}
        >
          View Project <FiArrowUpRight />
        </button>
      </div>
    </article>
  );
}

export default memo(ProjectCard);
