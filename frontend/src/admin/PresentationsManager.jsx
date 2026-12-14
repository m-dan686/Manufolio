import React, { Suspense, lazy, useState } from "react";
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiUpload,
  FiDownload,
  FiEye,
  FiMonitor,
  FiX
} from "react-icons/fi";
import { usePortfolio } from "../context/PortfolioContext";
import { CMS_BUCKETS, uploadCmsFile } from "../services/cms/storageService";
import {
  savePresentationRecord,
  deletePresentationRecord
} from "../services/cms/presentationService";
import { triggerResourceDownload } from "../services/fileService";
import ConfirmDialog from "../components/modals/ConfirmDialog";
import { formatBytes, resolveAssetUrl } from "../utils/formatting";

const CertificateModal = lazy(() => import("../components/modals/CertificateModal"));

const emptyForm = {
  id: null,
  title: "",
  description: "",
  relatedProjectId: "",
  fileName: "",
  fileUrl: "",
  storagePath: "",
  fileId: "",
  fileType: "application/pdf",
  fileSize: 0,
  thumbnailUrl: "",
  thumbnailStoragePath: "",
  thumbnailFileId: "",
  displayOrder: 1,
  isPublished: true
};

const PresentationsManager = () => {
  const { presentations, projects, refreshPortfolioData } = usePortfolio();
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [previewPres, setPreviewPres] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openCreate = () => {
    setForm({ ...emptyForm, displayOrder: presentations.length + 1 });
    setError("");
    setEditing("new");
  };

  const openEdit = (pres) => {
    setForm({ ...emptyForm, ...pres });
    setError("");
    setEditing(pres.id);
  };

  const handleUploadFile = async (e, kind) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploading(true);
    setUploadProgress(15);

    try {
      const allowedTypes =
        kind === "thumb"
          ? ["image/png", "image/jpeg", "image/webp", "image/*", ".png", ".jpg", ".jpeg", ".webp"]
          : [
              "application/pdf",
              "application/vnd.ms-powerpoint",
              "application/vnd.openxmlformats-officedocument.presentationml.presentation",
              ".pdf",
              ".ppt",
              ".pptx"
            ];

      const res = await uploadCmsFile(
        CMS_BUCKETS.PRESENTATIONS,
        file,
        { maxBytes: 25 * 1024 * 1024, allowedTypes },
        (pct) => setUploadProgress(pct)
      );

      if (kind === "thumb") {
        setForm((prev) => ({
          ...prev,
          thumbnailUrl: res.fileUrl,
          thumbnailStoragePath: res.storagePath,
          thumbnailFileId: res.fileId
        }));
      } else {
        setForm((prev) => ({
          ...prev,
          fileName: res.fileName,
          fileUrl: res.fileUrl || res.fileName,
          storagePath: res.storagePath,
          fileId: res.fileId,
          fileType: res.fileType,
          fileSize: res.fileSize,
          title: prev.title || res.fileName.replace(/\.[^/.]+$/, "")
        }));
      }
    } catch (err) {
      setError(err.message || "Presentation upload failed.");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      await savePresentationRecord(form);
      await refreshPortfolioData();
      setEditing(null);
      setNotice("Presentation saved successfully.");
    } catch (err) {
      setError(err.message || "Failed to save presentation.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError("");
    try {
      await deletePresentationRecord(deleteTarget);
      await refreshPortfolioData();
      setNotice(`Deleted presentation "${deleteTarget.title}".`);
    } catch (err) {
      setError(err.message || "Failed to delete presentation.");
    } finally {
      setDeleteTarget(null);
    }
  };

  const isPdfFile = (pres) =>
    (pres.fileType || "").includes("pdf") || String(pres.fileName || pres.fileUrl || "").toLowerCase().endsWith(".pdf");

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-[var(--orange)]">
            Slide Decks &amp; Technical Briefs
          </span>
          <h1 className="text-3xl font-extrabold mt-1">
            Presentations <span className="text-[var(--green)]">Manager</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Upload PPT, PPTX, or PDF decks, link them to portfolio projects, preview PDFs inline, or download decks cleanly.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-[#0B0D0C] border-none cursor-pointer"
          style={{ backgroundColor: "var(--orange-solid)" }}
        >
          <FiPlus /> Upload Presentation
        </button>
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

      {editing && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl p-6 border-2 border-[var(--green)] space-y-4"
          style={{ backgroundColor: "var(--card-bg)" }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">
              {editing === "new" ? "Add Presentation" : "Edit Presentation"}
            </h2>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-2 rounded-lg bg-transparent border-none text-[var(--text-primary)] cursor-pointer"
              aria-label="Close presentation editor"
            >
              <FiX />
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Presentation Title *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Related Project</label>
              <select
                value={form.relatedProjectId}
                onChange={(e) => setForm({ ...form, relatedProjectId: e.target.value })}
                className="w-full px-3 py-2 text-sm"
              >
                <option value="">None (Standalone Presentation)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-dashed border-[var(--border-neutral)] space-y-2">
              <p className="text-xs font-mono font-bold uppercase text-[var(--text-muted)]">
                Presentation File (.ppt, .pptx, .pdf) *
              </p>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border-neutral)] text-xs font-mono font-bold cursor-pointer">
                <FiUpload className="text-[var(--green)]" /> Choose Deck File
                <input
                  type="file"
                  accept=".ppt,.pptx,.pdf,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                  onChange={(e) => handleUploadFile(e, "deck")}
                  className="sr-only"
                />
              </label>
              {form.fileName && (
                <p className="text-xs font-mono text-[var(--green)] truncate">
                  Selected: {form.fileName} {form.fileSize ? `(${formatBytes(form.fileSize)})` : ""}
                </p>
              )}
              {!form.fileName && form.fileUrl && (
                <p className="text-xs font-mono text-[var(--text-muted)] truncate">URL: {form.fileUrl}</p>
              )}
            </div>

            <div className="p-4 rounded-xl border border-dashed border-[var(--border-neutral)] space-y-2">
              <p className="text-xs font-mono font-bold uppercase text-[var(--text-muted)]">
                Optional Cover Thumbnail
              </p>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border-neutral)] text-xs font-mono font-bold cursor-pointer">
                <FiUpload className="text-[var(--orange)]" /> Choose Image
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,image/*"
                  onChange={(e) => handleUploadFile(e, "thumb")}
                  className="sr-only"
                />
              </label>
              {form.thumbnailUrl && (
                <p className="text-xs font-mono text-[var(--orange)] truncate">Thumbnail uploaded</p>
              )}
            </div>
          </div>

          {uploading && (
            <div className="h-1.5 rounded-full overflow-hidden bg-white/10">
              <div className="h-full bg-[var(--green)]" style={{ width: `${uploadProgress}%` }} />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-mono cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                />
                Published
              </label>
              <label className="flex items-center gap-2 text-xs font-mono">
                Order:
                <input
                  type="number"
                  value={form.displayOrder}
                  onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                  className="w-20 px-2 py-1 text-xs font-mono"
                  min={0}
                />
              </label>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-[var(--border-neutral)] text-xs font-mono bg-transparent text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="px-5 py-2 rounded-xl bg-[var(--green)] text-white text-xs font-mono font-bold border-none cursor-pointer disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Presentation"}
              </button>
            </div>
          </div>
        </form>
      )}

      {presentations.length === 0 ? (
        <div
          className="p-10 rounded-2xl border text-center text-sm font-mono text-[var(--text-muted)]"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          No presentations uploaded yet. Upload PDF slides or PPT/PPTX decks and associate them with your projects.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {presentations.map((pres) => {
            const linkedProject = projects.find((p) => String(p.id) === String(pres.relatedProjectId));
            return (
              <div
                key={pres.id}
                className="rounded-2xl p-5 border flex flex-col justify-between gap-4"
                style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--orange)]">
                      <FiMonitor /> {isPdfFile(pres) ? "PDF DECK" : "PPT / PPTX"}
                    </span>
                    <span className="text-[0.65rem] font-mono text-[var(--text-muted)]">
                      #{pres.displayOrder ?? 1} {pres.isPublished === false ? "• Draft" : ""}
                    </span>
                  </div>
                  <h3 className="font-bold text-base">{pres.title}</h3>
                  {linkedProject && (
                    <p className="text-xs font-mono text-[var(--green)]">Project: {linkedProject.title}</p>
                  )}
                  {pres.description && (
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{pres.description}</p>
                  )}
                  <p className="text-[0.68rem] font-mono text-[var(--text-muted)] truncate">
                    {pres.fileName} {pres.fileSize ? `• ${formatBytes(pres.fileSize)}` : ""}
                  </p>
                </div>

                <div className="pt-3 border-t flex flex-wrap gap-2 items-center justify-between" style={{ borderColor: "var(--border-neutral)" }}>
                  <div className="flex gap-2">
                    {isPdfFile(pres) && (
                      <button
                        type="button"
                        onClick={() => setPreviewPres(pres)}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--border-neutral)] text-xs font-mono bg-transparent text-[var(--text-primary)] cursor-pointer inline-flex items-center gap-1"
                      >
                        <FiEye /> Preview
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        triggerResourceDownload({
                          fileId: pres.fileId,
                          filePath: pres.fileUrl,
                          name: pres.fileName || `${pres.title}.pdf`,
                          title: pres.title
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border-neutral)] text-xs font-mono bg-transparent text-[var(--text-primary)] cursor-pointer inline-flex items-center gap-1"
                    >
                      <FiDownload /> Download
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(pres)}
                      className="p-2 rounded-lg border border-[var(--border-neutral)] bg-transparent text-[var(--text-primary)] cursor-pointer"
                      aria-label={`Edit ${pres.title}`}
                    >
                      <FiEdit2 />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(pres)}
                      className="p-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 bg-transparent cursor-pointer"
                      aria-label={`Delete ${pres.title}`}
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Suspense fallback={null}>
        {previewPres && (
          <CertificateModal
            isOpen={Boolean(previewPres)}
            onClose={() => setPreviewPres(null)}
            pdf={resolveAssetUrl(previewPres.fileUrl)}
            fileId={previewPres.fileId}
            title={previewPres.title}
            issuer={previewPres.fileName}
          />
        )}
      </Suspense>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Presentation?"
        message={`Permanently delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default PresentationsManager;
