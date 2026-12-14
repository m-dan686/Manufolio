import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { FiX, FiChevronLeft, FiChevronRight, FiCalendar, FiMapPin, FiUser } from "react-icons/fi";

export default function GalleryLightbox({
  items = [],
  activeIndex = 0,
  onClose,
  onNavigate
}) {
  const touchStartX = useRef(null);
  const current = items[activeIndex];

  useEffect(() => {
    if (!current) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft" && items.length > 1) {
        onNavigate((activeIndex - 1 + items.length) % items.length);
      } else if (e.key === "ArrowRight" && items.length > 1) {
        onNavigate((activeIndex + 1) % items.length);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [current, activeIndex, items.length, onClose, onNavigate]);

  if (!current) return null;

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || items.length <= 1) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== "number") return;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (delta > 50) {
      onNavigate((activeIndex - 1 + items.length) % items.length);
    } else if (delta < -50) {
      onNavigate((activeIndex + 1) % items.length);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-3 sm:p-6 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label={current.title || "Gallery Photograph"}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl rounded-2xl overflow-hidden border shadow-2xl flex flex-col max-h-[92vh]"
        style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--card-border)" }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Top Bar */}
        <div
          className="px-4 sm:px-6 py-3.5 border-b flex items-center justify-between gap-4"
          style={{ borderColor: "var(--border-neutral)", backgroundColor: "var(--card-bg)" }}
        >
          <div className="min-w-0 flex items-center gap-2.5">
            <span
              className="px-2.5 py-0.5 rounded-full text-[0.65rem] font-mono font-bold uppercase flex-shrink-0"
              style={{ backgroundColor: "var(--green-soft)", color: "var(--green)" }}
            >
              {current.category}
            </span>
            <h3 className="text-sm sm:text-base font-bold truncate" style={{ color: "var(--text-primary)" }}>
              {current.title}
            </h3>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {items.length > 1 && (
              <span className="text-xs font-mono text-[var(--text-muted)]">
                {activeIndex + 1} / {items.length}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full border border-[var(--border-neutral)] bg-transparent text-[var(--text-primary)] hover:border-red-400 hover:text-red-400 cursor-pointer"
              aria-label="Close Lightbox"
            >
              <FiX className="text-lg" />
            </button>
          </div>
        </div>

        {/* Full-resolution image viewport */}
        <div className="relative flex-1 min-h-[260px] bg-black flex items-center justify-center overflow-hidden">
          <img
            src={current.imageUrl || current.thumbnailUrl}
            alt={current.title}
            className="max-h-[62vh] w-auto max-w-full object-contain select-none"
          />

          {items.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => onNavigate((activeIndex - 1 + items.length) % items.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/75 border border-white/15 text-white hover:border-[var(--orange)] cursor-pointer"
                aria-label="Previous Photograph"
              >
                <FiChevronLeft className="text-xl" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate((activeIndex + 1) % items.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/75 border border-white/15 text-white hover:border-[var(--orange)] cursor-pointer"
                aria-label="Next Photograph"
              >
                <FiChevronRight className="text-xl" />
              </button>
            </>
          )}
        </div>

        {/* Metadata Footer */}
        <div
          className="px-5 py-4 border-t space-y-2 overflow-y-auto"
          style={{ borderColor: "var(--border-neutral)", backgroundColor: "var(--card-bg)" }}
        >
          <div className="flex flex-wrap gap-3 text-xs font-mono text-[var(--text-secondary)]">
            {current.eventDate && (
              <span className="inline-flex items-center gap-1.5">
                <FiCalendar className="text-[var(--orange)]" /> {current.eventDate}
              </span>
            )}
            {current.location && (
              <span className="inline-flex items-center gap-1.5">
                <FiMapPin className="text-[var(--green)]" /> {current.location}
              </span>
            )}
            {current.eventRole && (
              <span className="inline-flex items-center gap-1.5">
                <FiUser className="text-[var(--orange)]" /> {current.eventRole}
              </span>
            )}
          </div>
          {current.caption && (
            <p className="text-xs font-mono text-[var(--green)]">{current.caption}</p>
          )}
          {current.description && (
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{current.description}</p>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
