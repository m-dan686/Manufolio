import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { resolveAssetUrl } from "../utils/formatting";

export default function PPTViewer({ project, onClose }) {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    const escHandler = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", escHandler);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", escHandler);
    };
  }, [onClose]);

  if (!project || !project.pptEmbed) return null;

  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
  const embedSrc = resolveAssetUrl(project.pptEmbed);

  return createPortal(
    <div className="ppt-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={`${project.title} presentation`}>
      <div
        className="ppt-modal animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
      >
        <button className="ppt-close" onClick={onClose} aria-label="Close presentation viewer">
          ✕
        </button>

        {isMobile ? (
          <div className="ppt-sim p-6">
            <h2>{project.title}</h2>
            <p>Presentation preview works best in a full desktop frame.</p>
            <a
              href={embedSrc.replace("/embed", "/present")}
              target="_blank"
              rel="noreferrer"
              className="view-btn"
            >
              Open Presentation →
            </a>
          </div>
        ) : (
          <>
            {!loaded && (
              <div className="ppt-loader">
                <div className="loader-bar" />
                <div className="loader-bar" />
                <div className="loader-bar" />
              </div>
            )}

            <iframe
              src={embedSrc}
              title={project.title}
              frameBorder="0"
              allowFullScreen
              onLoad={() => setLoaded(true)}
              style={{ opacity: loaded ? 1 : 0 }}
            />
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
