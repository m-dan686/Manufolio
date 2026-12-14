import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FiX, FiDownload, FiExternalLink } from "react-icons/fi";
import { getStoredFile } from "../../services/fileService";
import { resolveAssetUrl } from "../../utils/formatting";

const CertificateModal = ({
  isOpen,
  onClose,
  pdf,
  image,
  fileId,
  title,
  issuer,
  date,
  description,
  credentialUrl
}) => {
  const [resolvedUrl, setResolvedUrl] = useState("");
  const [mimeType, setMimeType] = useState("");

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    let active = true;
    const rawTarget = pdf || image || "";
    if (fileId) {
      getStoredFile(fileId)
        .then((record) => {
          if (active && record?.dataUrl) {
            setResolvedUrl(record.dataUrl);
            setMimeType(record.mimeType || "");
          } else if (active) {
            setResolvedUrl(resolveAssetUrl(rawTarget));
            setMimeType("");
          }
        })
        .catch(() => {
          if (active) setResolvedUrl(resolveAssetUrl(rawTarget));
        });
    } else {
      setResolvedUrl(resolveAssetUrl(rawTarget));
      setMimeType("");
    }
    return () => {
      active = false;
    };
  }, [pdf, image, fileId]);

  if (!isOpen) return null;

  const cleanResolvedPath = String(resolvedUrl || "").split("?")[0].split("#")[0].toLowerCase();
  const isPdf =
    mimeType === "application/pdf" ||
    cleanResolvedPath.endsWith(".pdf") ||
    resolvedUrl.startsWith("data:application/pdf");

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 transition-opacity duration-300 animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title || "Certificate Viewer"}
    >
      <div
        className="relative w-full max-w-6xl h-[90vh] bg-[var(--bg-secondary)] rounded-2xl overflow-hidden shadow-2xl border border-[var(--card-border)] transform-gpu transition-all duration-300 animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="absolute top-0 left-0 right-0 z-50 px-6 py-3.5 bg-black/80 backdrop-blur-md flex justify-between items-center border-b border-white/10 gap-4">
          <div className="min-w-0">
            <h3 className="text-sm font-mono font-bold text-white truncate">
              {title}
            </h3>
            {(issuer || date) && (
              <p className="text-[0.65rem] font-mono text-white/60 truncate">
                {[issuer, date].filter(Boolean).join(" • ")}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {credentialUrl && (
              <a
                href={credentialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-full bg-white/10 hover:bg-[var(--orange)] text-white text-xs font-mono font-bold flex items-center gap-1.5 transition-colors"
              >
                <FiExternalLink /> Verify
              </a>
            )}
            {resolvedUrl && (
              <a
                href={resolvedUrl}
                download={`${title || "certificate"}`}
                className="px-3 py-2 rounded-full bg-white/10 hover:bg-[var(--green)] text-white text-xs font-mono font-bold flex items-center gap-1.5 transition-colors"
              >
                <FiDownload /> Download
              </a>
            )}
            <button
              onClick={onClose}
              className="bg-black/60 hover:bg-red-500 text-white rounded-full p-2.5 transition-colors shadow-lg border border-white/10 cursor-pointer"
              aria-label="Close Modal"
            >
              <FiX className="text-xl" />
            </button>
          </div>
        </div>

        {/* Viewer */}
        <div className="w-full h-full pt-16 bg-black flex flex-col">
          {description && (
            <div className="px-6 py-2 text-xs text-white/80 border-b border-white/10 bg-[#121513] flex-shrink-0">
              {description}
            </div>
          )}
          <div className="flex-1 min-h-0">
          {isPdf ? (
            <iframe
              src={`${resolvedUrl}#toolbar=0&navpanes=0&scrollbar=1`}
              title={title}
              className="w-full h-full border-none"
            />
          ) : (
            <img
              src={resolvedUrl}
              alt={title}
              className="w-full h-full object-contain bg-black"
            />
          )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default CertificateModal;
