import React from "react";
import { FiImage } from "react-icons/fi";

export default function ProjectScreenshotPlaceholder({ project, className = "" }) {
  const tag = project?.placeholderTag || project?.category || "PROJECT";
  const isPending = project?.projectStatus === "placeholder";

  return (
    <div
      className={`relative w-full aspect-video overflow-hidden flex flex-col items-center justify-center p-5 select-none ${className}`}
      style={{
        backgroundColor: "var(--bg-secondary)",
        backgroundImage: isPending
          ? "radial-gradient(circle at 20% 20%, rgba(255, 122, 0, 0.14), transparent 55%), linear-gradient(rgba(255, 122, 0, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(31, 157, 85, 0.06) 1px, transparent 1px)"
          : "radial-gradient(circle at 80% 20%, rgba(31, 157, 85, 0.16), transparent 55%), linear-gradient(rgba(31, 157, 85, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 122, 0, 0.06) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 28px 28px, 28px 28px"
      }}
      aria-label={`${project?.title || "Project"} screenshot placeholder`}
    >
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center mb-2.5 border"
        style={{
          backgroundColor: isPending ? "var(--orange-soft)" : "var(--green-soft)",
          borderColor: isPending ? "rgba(var(--orange-rgb), 0.35)" : "rgba(var(--green-rgb), 0.35)",
          color: isPending ? "var(--orange)" : "var(--green)"
        }}
      >
        <FiImage className="text-xl" />
      </div>

      <span className="text-[0.7rem] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]">
        {tag}
      </span>

      <span
        className="mt-2 px-2.5 py-0.5 rounded-full text-[0.65rem] font-mono font-semibold border"
        style={{
          backgroundColor: "var(--card-bg)",
          borderColor: "var(--border-neutral)",
          color: "var(--text-muted)"
        }}
      >
        Screenshot Coming Soon
      </span>
    </div>
  );
}
