import React, { useEffect, useMemo, useRef, useState } from "react";
import { FiDownload, FiFileText, FiLock, FiX, FiCheckCircle } from "react-icons/fi";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import TextReveal from "../components/animations/TextReveal";
import { BorderTrail } from "../components/ui/border-trail";
import { usePortfolio } from "../context/PortfolioContext";
import { triggerResourceDownload } from "../services/fileService";

gsap.registerPlugin(ScrollTrigger);

const Downloads = () => {
  const { downloads, activeResume } = usePortfolio();
  const sectionRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [passwordInput, setPasswordInput] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [downloadError, setDownloadError] = useState("");

  const mergedDownloads = useMemo(() => {
    const base = Array.isArray(downloads) ? [...downloads] : [];
    if (!activeResume) return base;
    const resumeIdx = base.findIndex(
      (item) => item.id === "resume-pdf" || String(item.category || "").toLowerCase() === "resume"
    );
    const syncedResume = {
      id: "resume-pdf",
      title: activeResume.title || "Professional Resume",
      name: activeResume.fileName || "Manu Anandan G - Resume.pdf",
      filePath: activeResume.fileUrl || activeResume.filePath || "files/Manu Anandan G - Resume.pdf",
      fileId: activeResume.fileId || "",
      category: "Resume",
      version: activeResume.version || "",
      protected: false
    };
    if (resumeIdx >= 0) {
      base[resumeIdx] = { ...base[resumeIdx], ...syncedResume };
      return base;
    }
    return [syncedResume, ...base];
  }, [downloads, activeResume]);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!sectionRef.current || prefersReducedMotion) return undefined;

    const ctx = gsap.context(() => {
      ScrollTrigger.batch(".vault-card", {
        start: "top 88%",
        onEnter: (batch) => {
          gsap.fromTo(
            batch,
            { y: 40, opacity: 0, scale: 0.96 },
            { y: 0, opacity: 1, scale: 1, duration: 0.65, stagger: 0.08, ease: "power3.out", overwrite: true }
          );
        },
        onLeaveBack: (batch) => {
          gsap.to(batch, { opacity: 0, y: 30, duration: 0.35, overwrite: true });
        }
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const executeDownload = async (file) => {
    setDownloadError("");
    try {
      await triggerResourceDownload(file);
    } catch (err) {
      setDownloadError(err.message || "Unable to download file.");
    }
  };

  const handleDownloadClick = (file) => {
    if (!file.protected) {
      executeDownload(file);
    } else {
      setSelectedFile(file);
      setPasswordInput("");
      setErrorMsg("");
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    const expectedPassword = `${selectedFile.name}@manu123`;
    if (passwordInput.trim() === expectedPassword) {
      await executeDownload(selectedFile);
      setSelectedFile(null);
    } else {
      setErrorMsg(`Invalid passkey. Format required: ${selectedFile.name}@manu123`);
    }
  };

  return (
    <section id="downloads" ref={sectionRef} className="py-20 relative z-[1]">
      <div className="container mx-auto px-6">
        <div className="mb-14">
          <div className="flex items-center gap-3 mb-2">
            <span
              className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
              style={{
                backgroundColor: "var(--green-soft)",
                color: "var(--green)",
                border: "1px solid rgba(var(--green-rgb), 0.2)"
              }}
            >
              05 / DOWNLOADS
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">DOCUMENT ARCHIVE</span>
          </div>
          <TextReveal text="Personal & Academic Records" as="h2" className="text-4xl md:text-5xl font-extrabold mb-3" style={{ color: "var(--text-primary)" }} />
          <p className="text-sm max-w-lg" style={{ color: "var(--text-secondary)" }}>
            Access academic marksheets and professional resume files from the verified repository.
          </p>
          {downloadError && (
            <div className="mt-4 p-3 rounded-xl text-xs font-mono text-red-500 bg-red-500/10 border border-red-500/30 max-w-lg">
              {downloadError}
            </div>
          )}
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5 max-w-6xl mx-auto">
          {mergedDownloads.map((file, idx) => (
            <div
              key={file.id || file.name}
              className="vault-card group relative overflow-hidden p-5 rounded-2xl transition-all duration-300 hover:-translate-y-1.5 cursor-pointer shadow-md flex flex-col justify-between"
              style={{ backgroundColor: "var(--card-bg)", border: "1.5px solid var(--card-border)" }}
            >
              <BorderTrail color={idx === 0 ? "var(--orange)" : "var(--green)"} duration={5} />

              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div
                    className="p-3 rounded-xl flex items-center justify-center transition-transform duration-200 group-hover:scale-110"
                    style={{ backgroundColor: "rgba(var(--green-rgb), 0.12)" }}
                  >
                    <FiFileText className="text-xl" style={{ color: "var(--green)" }} />
                  </div>
                  {file.protected ? (
                    <span
                      className="flex items-center gap-1 text-[0.65rem] font-mono font-bold px-2 py-0.5 rounded"
                      style={{ backgroundColor: "var(--orange-soft)", color: "var(--orange)" }}
                    >
                      <FiLock className="text-xs" /> CONVENIENCE LOCK
                    </span>
                  ) : (
                    <span
                      className="flex items-center gap-1 text-[0.65rem] font-mono font-bold px-2 py-0.5 rounded"
                      style={{ backgroundColor: "var(--green-soft)", color: "var(--green)" }}
                    >
                      <FiCheckCircle className="text-xs" /> PUBLIC
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-base line-clamp-1 mb-1" style={{ color: "var(--text-primary)" }}>
                  {file.title || file.label}
                </h3>
                <p className="text-xs font-mono mb-4 truncate" style={{ color: "var(--text-muted)" }}>
                  {file.name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleDownloadClick(file)}
                className="w-full py-2.5 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer border-none shadow-sm"
                style={{ backgroundColor: file.protected ? "var(--orange-solid)" : "var(--green-solid)" }}
              >
                <FiDownload /> {file.protected ? "Verify & Download" : "Download File"}
              </button>
            </div>
          ))}
        </div>
      </div>

      {selectedFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md p-6 rounded-2xl shadow-2xl bg-[var(--card-bg)] border-2 border-[var(--orange)] animate-scaleUp">
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              className="absolute top-4 right-4 text-xl border-none bg-transparent cursor-pointer text-[var(--text-primary)]"
              aria-label="Close download verification modal"
            >
              <FiX />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-xl bg-[var(--orange-soft)] text-[var(--orange)]">
                <FiLock className="text-2xl" />
              </div>
              <div>
                <h3 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                  Client-Side Passkey Gate
                </h3>
                <p className="text-xs font-mono" style={{ color: "var(--orange)" }}>
                  {selectedFile.name}
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed mb-4" style={{ color: "var(--text-secondary)" }}>
              Client-side convenience prompt (static assets remain public in the bundle). Enter passkey in format:{" "}
              <code className="text-[var(--orange)] font-mono">{selectedFile.name}@manu123</code>
            </p>

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter Passkey"
                  className="w-full text-sm font-mono"
                  autoFocus
                />
                {errorMsg && <p className="text-xs font-mono mt-1 text-red-500">{errorMsg}</p>}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  className="w-1/2 py-2.5 rounded-xl font-bold text-xs border border-[var(--border-neutral)] bg-transparent text-[var(--text-primary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2.5 rounded-xl font-bold text-xs text-white bg-[var(--orange)] border-none cursor-pointer"
                >
                  Unlock &amp; Download
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

export default Downloads;
