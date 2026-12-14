import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { FiX, FiGithub, FiExternalLink, FiMonitor, FiDownload } from "react-icons/fi";
import ResolvedImage from "../ResolvedImage";
import ProjectScreenshotPlaceholder from "../ProjectScreenshotPlaceholder";
import { triggerResourceDownload } from "../../services/fileService";

export default function ProjectDetailModal({
  project,
  linkedPresentation,
  relatedLinks = [],
  onClose,
  onOpenPresentation
}) {
  useEffect(() => {
    if (!project) return undefined;
    document.body.style.overflow = "hidden";
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKey);
    };
  }, [project, onClose]);

  if (!project) return null;

  const technologies = project.technologies || project.tech || [];
  const hasImage = Boolean(project.image || project.imageFileId) && project.imageStatus !== "placeholder";
  const screenshots = Array.isArray(project.screenshots) ? project.screenshots : [];

  const isCmsPdfDeck =
    linkedPresentation &&
    ((linkedPresentation.fileType || "").includes("pdf") ||
      String(linkedPresentation.fileName || linkedPresentation.fileUrl || "").toLowerCase().endsWith(".pdf"));

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={project.title}
    >
      <div
        className="relative w-full max-w-3xl rounded-3xl overflow-hidden shadow-2xl border-2 max-h-[90vh] flex flex-col"
        style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--orange)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative w-full aspect-video max-h-72 overflow-hidden bg-black/40 flex-shrink-0">
          {hasImage ? (
            <ResolvedImage
              src={project.image}
              fileId={project.imageFileId}
              alt={project.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <ProjectScreenshotPlaceholder project={project} className="h-full" />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent pointer-events-none" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close project modal"
            className="absolute top-4 right-4 p-2.5 rounded-full bg-black/75 hover:bg-[var(--orange)] text-white border border-white/20 transition-colors cursor-pointer"
          >
            <FiX className="text-lg" />
          </button>

          <div className="absolute bottom-4 left-6 right-6">
            <span
              className="inline-block text-[0.65rem] font-mono font-bold uppercase tracking-widest px-2.5 py-1 rounded mb-2"
              style={{
                backgroundColor: "rgba(21, 150, 92, 0.25)",
                color: "#6ee7b7",
                border: "1px solid rgba(110, 231, 183, 0.35)"
              }}
            >
              {project.category || "PROJECT"}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
              {project.title}
            </h2>
          </div>
        </div>

        <div className="p-6 sm:p-8 overflow-y-auto space-y-6">
          {(project.startDate || project.completionDate) && (
            <div className="text-xs font-mono text-[var(--text-muted)]">
              Timeline: {[project.startDate, project.completionDate].filter(Boolean).join(" – ")}
            </div>
          )}

          <div>
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider mb-2" style={{ color: "var(--orange)" }}>
              Project Overview
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {project.description}
            </p>
          </div>

          {screenshots.length > 0 && (
            <div>
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider mb-2" style={{ color: "var(--orange)" }}>
                Additional Screenshots
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {screenshots.map((shot, idx) => (
                  <div key={idx} className="aspect-video rounded-xl overflow-hidden border" style={{ borderColor: "var(--border-neutral)" }}>
                    <ResolvedImage
                      src={shot.url}
                      fileId={shot.fileId}
                      alt={`${project.title} screenshot ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider mb-2.5" style={{ color: "var(--green)" }}>
              Technology Stack
            </h3>
            {technologies.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {technologies.map((item) => (
                  <span
                    key={item}
                    className="px-3 py-1 rounded-lg text-xs font-mono font-bold"
                    style={{
                      backgroundColor: "rgba(var(--green-rgb), 0.12)",
                      color: "var(--green)",
                      border: "1px solid rgba(var(--green-rgb), 0.22)"
                    }}
                  >
                    {item}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs font-mono" style={{ color: "var(--text-muted)" }}>
                Technology stack details will be populated once the repository is publicly available.
              </p>
            )}
          </div>

          <div className="pt-4 border-t flex flex-wrap gap-3 items-center justify-between" style={{ borderColor: "var(--border-neutral)" }}>
            <div className="flex flex-wrap gap-2.5">
              {project.githubUrl && (
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-white"
                  style={{ backgroundColor: "var(--green)" }}
                >
                  <FiGithub /> View Repository
                </a>
              )}

              {project.liveUrl && (
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-[#0B0D0C]"
                  style={{ backgroundColor: "var(--orange)" }}
                >
                  <FiExternalLink /> Live Demo
                </a>
              )}

              {linkedPresentation && isCmsPdfDeck && (
                <button
                  type="button"
                  onClick={() => onOpenPresentation(project, linkedPresentation)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold border bg-transparent cursor-pointer"
                  style={{ borderColor: "var(--orange)", color: "var(--orange)" }}
                >
                  <FiMonitor /> View Presentation PDF
                </button>
              )}

              {linkedPresentation && !isCmsPdfDeck && (
                <button
                  type="button"
                  onClick={() =>
                    triggerResourceDownload({
                      fileId: linkedPresentation.fileId,
                      filePath: linkedPresentation.fileUrl,
                      name: linkedPresentation.fileName || `${project.title}-deck.pptx`,
                      title: linkedPresentation.title
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold border bg-transparent cursor-pointer"
                  style={{ borderColor: "var(--orange)", color: "var(--orange)" }}
                >
                  <FiDownload /> Download Presentation Deck
                </button>
              )}

              {!linkedPresentation && project.pptEmbed && (
                <button
                  type="button"
                  onClick={() => onOpenPresentation(project, null)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold border bg-transparent cursor-pointer"
                  style={{ borderColor: "var(--orange)", color: "var(--orange)" }}
                >
                  <FiMonitor /> Open Presentation
                </button>
              )}

              {relatedLinks.map((lnk) => (
                <a
                  key={lnk.id}
                  href={lnk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-mono border"
                  style={{ borderColor: "var(--border-neutral)", color: "var(--text-primary)" }}
                >
                  <FiExternalLink /> {lnk.title}
                </a>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-mono font-bold border bg-transparent cursor-pointer"
              style={{ borderColor: "var(--border-neutral)", color: "var(--text-secondary)" }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
