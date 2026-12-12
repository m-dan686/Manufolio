import React, { Suspense, lazy, useState } from "react";
import { FiPlus, FiEdit2, FiTrash2, FiX, FiUpload, FiEye } from "react-icons/fi";
import { usePortfolio } from "../context/PortfolioContext";
import { saveCertificate, removeCertificate } from "../services/contentService";
import { storeUploadedFile } from "../services/fileService";
import ResolvedImage from "../components/ResolvedImage";
import ConfirmDialog from "../components/modals/ConfirmDialog";

const CertificateModal = lazy(() => import("../components/modals/CertificateModal"));

const emptyCert = {
  id: null,
  title: "",
  issuer: "",
  category: "General",
  date: "2026",
  image: "",
  imageFileId: "",
  pdf: "",
  pdfFileId: ""
};

const AdminCertificates = () => {
  const { certificates, refreshPortfolioData } = usePortfolio();
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyCert);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [previewCert, setPreviewCert] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openCreate = () => {
    setForm(emptyCert);
    setError("");
    setEditing("new");
  };

  const openEdit = (cert) => {
    setForm({
      id: cert.id,
      title: cert.title || "",
      issuer: cert.issuer || "",
      category: cert.category || "General",
      date: cert.date || "",
      image: cert.image || "",
      imageFileId: cert.imageFileId || "",
      pdf: cert.pdf || "",
      pdfFileId: cert.pdfFileId || ""
    });
    setError("");
    setEditing(cert.id);
  };

  const handleUpload = async (e, kind) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const stored = await storeUploadedFile(file, {
        maxBytes: 10 * 1024 * 1024,
        allowedTypes: kind === "pdf" ? ["application/pdf", "image/*"] : ["image/*"]
      });
      if (kind === "image") {
        setForm((prev) => ({ ...prev, imageFileId: stored.id, image: stored.name }));
      } else {
        setForm((prev) => ({ ...prev, pdfFileId: stored.id, pdf: stored.name }));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await saveCertificate(form);
      await refreshPortfolioData();
      setEditing(null);
    } catch (err) {
      setError(err.message || "Failed to save certificate.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    await removeCertificate(deleteTarget.id);
    setDeleteTarget(null);
    await refreshPortfolioData();
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-[var(--orange)]">
            Content Management
          </span>
          <h1 className="text-3xl font-extrabold mt-1">
            Certificate <span className="text-[var(--green)]">Manager</span>
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-mono font-bold text-white bg-[var(--green)] border-none cursor-pointer shadow-md"
        >
          <FiPlus /> Add Certificate
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {certificates.map((cert) => (
          <div
            key={cert.id}
            className="rounded-2xl border overflow-hidden flex flex-col justify-between"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
          >
            <div>
              <div className="aspect-video bg-black/30 overflow-hidden relative">
                <ResolvedImage
                  src={cert.image}
                  fileId={cert.imageFileId}
                  alt={cert.title}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded text-[0.65rem] font-mono bg-black/70 text-white">
                  {cert.category || "General"}
                </span>
              </div>
              <div className="p-4 space-y-1">
                <h3 className="font-bold text-sm line-clamp-2">{cert.title}</h3>
                <p className="text-xs font-mono text-[var(--text-muted)]">
                  {[cert.issuer, cert.date].filter(Boolean).join(" • ")}
                </p>
              </div>
            </div>

            <div className="p-3.5 border-t flex justify-end gap-2" style={{ borderColor: "var(--border-neutral)" }}>
              <button
                type="button"
                onClick={() => setPreviewCert(cert)}
                className="p-2 rounded-lg border bg-transparent cursor-pointer text-[var(--text-secondary)]"
                style={{ borderColor: "var(--border-neutral)" }}
                title="Preview certificate"
              >
                <FiEye />
              </button>
              <button
                type="button"
                onClick={() => openEdit(cert)}
                className="p-2 rounded-lg border bg-transparent cursor-pointer text-[var(--text-primary)]"
                style={{ borderColor: "var(--border-neutral)" }}
                title="Edit certificate"
              >
                <FiEdit2 />
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(cert)}
                className="p-2 rounded-lg text-red-400 bg-red-500/10 border border-red-500/30 cursor-pointer"
                title="Delete certificate"
              >
                <FiTrash2 />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setEditing(null)}>
          <div
            className="w-full max-w-xl rounded-2xl border p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-xl font-bold">{editing === "new" ? "Add Certificate" : "Edit Certificate"}</h3>
              <button type="button" onClick={() => setEditing(null)} className="p-2 bg-transparent border-none cursor-pointer text-[var(--text-secondary)]">
                <FiX />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl text-xs font-mono text-red-400 bg-red-500/10 border border-red-500/30">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Title *</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Issuer</label>
                  <input
                    type="text"
                    value={form.issuer}
                    onChange={(e) => setForm({ ...form, issuer: e.target.value })}
                    className="w-full text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Category</label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Date</label>
                  <input
                    type="text"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Thumbnail Image Path</label>
                  <input
                    type="text"
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value, imageFileId: "" })}
                    className="w-full text-sm font-mono"
                  />
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-mono font-bold border cursor-pointer justify-center"
                       style={{ borderColor: "var(--green)", color: "var(--green)" }}>
                  <FiUpload /> Upload Image
                  <input type="file" accept="image/*" onChange={(e) => handleUpload(e, "image")} className="hidden" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">PDF / Full View Path</label>
                  <input
                    type="text"
                    value={form.pdf}
                    onChange={(e) => setForm({ ...form, pdf: e.target.value, pdfFileId: "" })}
                    className="w-full text-sm font-mono"
                  />
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-mono font-bold border cursor-pointer justify-center"
                       style={{ borderColor: "var(--orange)", color: "var(--orange)" }}>
                  <FiUpload /> Upload PDF / File
                  <input type="file" accept="application/pdf,image/*" onChange={(e) => handleUpload(e, "pdf")} className="hidden" />
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t" style={{ borderColor: "var(--border-neutral)" }}>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-xl text-xs font-mono font-bold border bg-transparent cursor-pointer"
                  style={{ borderColor: "var(--border-neutral)", color: "var(--text-secondary)" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl text-xs font-mono font-bold text-white bg-[var(--green)] border-none cursor-pointer"
                >
                  {saving ? "Saving..." : "Save Certificate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {previewCert && (
          <CertificateModal
            isOpen={Boolean(previewCert)}
            onClose={() => setPreviewCert(null)}
            pdf={previewCert?.pdf}
            image={previewCert?.image}
            fileId={previewCert?.pdfFileId || previewCert?.imageFileId}
            title={previewCert?.title}
            issuer={previewCert?.issuer}
            date={previewCert?.date}
          />
        )}
      </Suspense>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Certificate"
        message={`Remove "${deleteTarget?.title || ""}" from certifications?`}
        confirmLabel="Delete Certificate"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AdminCertificates;
