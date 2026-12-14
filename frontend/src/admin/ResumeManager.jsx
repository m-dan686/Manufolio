import React, { Suspense, lazy, useState } from "react";
import {
  FiUpload,
  FiDownload,
  FiEye,
  FiTrash2,
  FiCheckCircle,
  FiFileText,
  FiStar,
  FiX
} from "react-icons/fi";
import { usePortfolio } from "../context/PortfolioContext";
import {
  uploadNewResumeVersion,
  setActiveResume,
  deleteResumeVersion
} from "../services/cms/resumeService";
import { triggerResourceDownload } from "../services/fileService";
import ConfirmDialog from "../components/modals/ConfirmDialog";
import { formatBytes, formatDateTime, resolveAssetUrl } from "../utils/formatting";

const CertificateModal = lazy(() => import("../components/modals/CertificateModal"));

const ResumeManager = () => {
  const { resumes, activeResume, refreshPortfolioData } = usePortfolio();
  const [selectedFile, setSelectedFile] = useState(null);
  const [title, setTitle] = useState("Manu Anandan G — Resume");
  const [version, setVersion] = useState(`v${new Date().toISOString().slice(0, 10)}`);
  const [setActiveOnUpload, setSetActiveOnUpload] = useState(true);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [previewResume, setPreviewResume] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const handleFilePick = (file) => {
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!["pdf", "docx", "doc"].includes(ext)) {
      setError("Unsupported file format. Upload a PDF or DOCX resume.");
      return;
    }
    setError("");
    setSelectedFile(file);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError("Please select a resume file first.");
      return;
    }
    setError("");
    setNotice("");
    setUploading(true);
    setProgress(10);

    try {
      const saved = await uploadNewResumeVersion(
        { file: selectedFile, title, version, setActive: setActiveOnUpload },
        (pct) => setProgress(pct)
      );
      await refreshPortfolioData();
      setSelectedFile(null);
      setProgress(0);
      setNotice(`Resume "${saved.version}" uploaded and saved successfully.`);
    } catch (err) {
      setError(err.message || "Failed to upload resume.");
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const handleActivate = async (resume) => {
    setError("");
    setNotice("");
    try {
      await setActiveResume(resume.id);
      await refreshPortfolioData();
      setNotice(`"${resume.version}" is now the active public resume.`);
    } catch (err) {
      setError(err.message || "Unable to update active resume.");
    }
  };

  const handleDownload = async (resume) => {
    setError("");
    try {
      await triggerResourceDownload({
        fileId: resume.fileId,
        filePath: resume.fileUrl || resume.filePath,
        name: resume.fileName || "Manu Anandan G - Resume.pdf",
        title: resume.title
      });
    } catch (err) {
      setError(err.message || "Unable to download resume.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError("");
    setNotice("");
    try {
      await deleteResumeVersion(deleteTarget);
      await refreshPortfolioData();
      setNotice(`Deleted outdated resume version "${deleteTarget.version}".`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err.message || "Unable to delete resume.");
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-[var(--orange)]">
            Resume Management
          </span>
          <h1 className="text-3xl font-extrabold mt-1">
            Resume <span className="text-[var(--green)]">Versions</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Upload PDF/DOCX versions, preview the active resume, switch active versions, and update the public Download Resume link automatically.
          </p>
        </div>

        {activeResume && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPreviewResume(activeResume)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold border bg-transparent cursor-pointer"
              style={{ borderColor: "var(--green)", color: "var(--green)" }}
            >
              <FiEye /> Preview Active
            </button>
            <button
              type="button"
              onClick={() => handleDownload(activeResume)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-[#0B0D0C] border-none cursor-pointer"
              style={{ backgroundColor: "var(--orange-solid)" }}
            >
              <FiDownload /> Download Active
            </button>
          </div>
        )}
      </header>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl text-xs font-mono text-red-400 bg-red-500/10 border border-red-500/30">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl text-xs font-mono border border-[var(--green)] bg-[var(--green-soft)] text-[var(--green)]">
          {notice}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Upload Form */}
        <form
          onSubmit={handleUpload}
          className="lg:col-span-5 rounded-2xl p-6 border space-y-4"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <h2 className="text-lg font-bold">Upload New Resume Version</h2>

          <div>
            <label htmlFor="resume-title" className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">
              Display Title *
            </label>
            <input
              id="resume-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label htmlFor="resume-version" className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">
              Version Tag *
            </label>
            <input
              id="resume-version"
              type="text"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="v2.0"
              className="w-full px-3 py-2 text-sm font-mono"
              required
            />
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilePick(e.dataTransfer.files?.[0]);
            }}
            className={`p-5 rounded-xl border-2 border-dashed text-center transition-colors ${
              isDragging ? "border-[var(--orange)] bg-[var(--orange-soft)]" : "border-[var(--border-neutral)]"
            }`}
          >
            <FiUpload className="text-2xl mx-auto mb-2 text-[var(--green)]" />
            <p className="text-xs font-mono text-[var(--text-secondary)] mb-2">
              Drag &amp; drop PDF or DOCX here, or browse file
            </p>
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono font-bold border border-[var(--border-neutral)] cursor-pointer">
              Select File
              <input
                type="file"
                accept=".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => handleFilePick(e.target.files?.[0])}
                className="sr-only"
              />
            </label>
            {selectedFile && (
              <div className="mt-3 p-2.5 rounded-lg border text-left flex items-center justify-between gap-2" style={{ borderColor: "var(--border-neutral)" }}>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{selectedFile.name}</p>
                  <p className="text-[0.68rem] font-mono text-[var(--text-muted)]">
                    {selectedFile.type || "Document"} • {formatBytes(selectedFile.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  className="p-1 bg-transparent border-none text-[var(--text-muted)] cursor-pointer"
                  aria-label="Remove selected file"
                >
                  <FiX />
                </button>
              </div>
            )}
          </div>

          {uploading && (
            <div className="space-y-1">
              <div className="h-1.5 rounded-full overflow-hidden bg-white/10">
                <div className="h-full bg-[var(--green)] transition-all" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-[0.68rem] font-mono text-[var(--green)]">Uploading... {progress}%</p>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs font-mono cursor-pointer">
            <input
              type="checkbox"
              checked={setActiveOnUpload}
              onChange={(e) => setSetActiveOnUpload(e.target.checked)}
            />
            Publish immediately as the active public resume
          </label>

          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="w-full py-2.5 rounded-xl bg-[var(--green)] text-white text-xs font-mono font-bold border-none cursor-pointer disabled:opacity-50"
          >
            {uploading ? "Uploading..." : "Upload Resume Version"}
          </button>
        </form>

        {/* Version History */}
        <div
          className="lg:col-span-7 rounded-2xl p-6 border space-y-4"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Version History ({resumes.length})</h2>
            <span className="text-xs font-mono text-[var(--text-muted)]">Active version powers Hero &amp; Downloads</span>
          </div>

          {resumes.length === 0 ? (
            <p className="text-sm font-mono text-[var(--text-muted)] py-6 text-center">
              No resume versions stored yet.
            </p>
          ) : (
            <div className="space-y-3">
              {resumes.map((res) => (
                <div
                  key={res.id}
                  className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{
                    backgroundColor: "var(--bg-secondary)",
                    borderColor: res.isActive ? "var(--green)" : "var(--border-neutral)"
                  }}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <FiFileText className={res.isActive ? "text-[var(--green)]" : "text-[var(--text-muted)]"} />
                      <span className="font-bold text-sm truncate">{res.title}</span>
                      <span className="px-2 py-0.5 rounded text-[0.65rem] font-mono bg-[var(--orange-soft)] text-[var(--orange)]">
                        {res.version}
                      </span>
                      {res.isActive && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[0.65rem] font-mono font-bold bg-[var(--green-soft)] text-[var(--green)]">
                          <FiCheckCircle /> ACTIVE PUBLIC
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-[var(--text-muted)] truncate">
                      {res.fileName} {res.fileSize ? `• ${formatBytes(res.fileSize)}` : ""} • Uploaded{" "}
                      {formatDateTime(res.uploadedAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    {(res.fileType || "").includes("pdf") || String(res.fileName || "").toLowerCase().endsWith(".pdf") ? (
                      <button
                        type="button"
                        onClick={() => setPreviewResume(res)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-mono border bg-transparent text-[var(--text-primary)] cursor-pointer inline-flex items-center gap-1"
                        style={{ borderColor: "var(--border-neutral)" }}
                      >
                        <FiEye /> Preview
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => handleDownload(res)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-mono border bg-transparent text-[var(--text-primary)] cursor-pointer inline-flex items-center gap-1"
                      style={{ borderColor: "var(--border-neutral)" }}
                    >
                      <FiDownload /> Download
                    </button>

                    {!res.isActive && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleActivate(res)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold border bg-transparent text-[var(--green)] cursor-pointer inline-flex items-center gap-1"
                          style={{ borderColor: "var(--green)" }}
                        >
                          <FiStar /> Set Active
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(res)}
                          className="p-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 bg-transparent cursor-pointer"
                          aria-label={`Delete ${res.version}`}
                        >
                          <FiTrash2 />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Suspense fallback={null}>
        {previewResume && (
          <CertificateModal
            isOpen={Boolean(previewResume)}
            onClose={() => setPreviewResume(null)}
            pdf={resolveAssetUrl(previewResume.fileUrl || previewResume.filePath)}
            fileId={previewResume.fileId}
            title={`${previewResume.title} (${previewResume.version})`}
            issuer={previewResume.fileName}
            date={formatDateTime(previewResume.uploadedAt)}
          />
        )}
      </Suspense>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Resume Version?"
        message={`Permanently delete outdated resume "${deleteTarget?.version}" (${deleteTarget?.fileName})? The active public resume remains untouched.`}
        confirmLabel="Delete Version"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default ResumeManager;
