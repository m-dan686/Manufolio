import React, { Suspense, lazy, useState } from "react";
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiX,
  FiUpload,
  FiEye,
  FiExternalLink,
  FiUploadCloud,
  FiFileText,
  FiEyeOff
} from "react-icons/fi";
import { usePortfolio } from "../context/PortfolioContext";
import {
  upsertCertificate,
  removeCertificateRecord
} from "../services/cms/certificateService";
import { isSupabaseConfigured } from "../services/cms/cmsClient";
import { runIndexedDbToSupabaseMigration } from "../services/cms/migrationService";
import { CMS_BUCKETS, uploadCmsFile } from "../services/cms/storageService";
import ResolvedImage from "../components/ResolvedImage";
import ConfirmDialog from "../components/modals/ConfirmDialog";
import { formatBytes } from "../utils/formatting";

const CertificateModal = lazy(() => import("../components/modals/CertificateModal"));

const emptyCert = {
  id: null,
  title: "",
  issuingOrganization: "",
  issueDate: "2026",
  category: "General",
  description: "",
  credentialUrl: "",
  fileUrl: "",
  fileType: "",
  storagePath: "",
  thumbnailUrl: "",
  thumbnailStoragePath: "",
  image: "",
  imageFileId: "",
  pdf: "",
  pdfFileId: "",
  displayOrder: 1,
  isPublished: true
};

const AdminCertificates = () => {
  const { certificates, refreshPortfolioData } = usePortfolio();
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyCert);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadedMeta, setUploadedMeta] = useState(null);
  const [saving, setSaving] = useState(false);
  const [previewCert, setPreviewCert] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [migratingLocal, setMigratingLocal] = useState(false);

  const cloudConfigured = isSupabaseConfigured();
  const localUnmigrated = certificates.filter((c) => c.source === "local");

  const handleMigrateLocalCertificates = async () => {
    setError("");
    setNotice("");
    setMigratingLocal(true);
    try {
      const report = await runIndexedDbToSupabaseMigration({ entityTypes: ["certificates"] });
      await refreshPortfolioData();
      const migratedCount = report.migrated.certificates.length;
      const skippedCount = report.skippedDuplicates.certificates.length;
      const failCount = report.failedRecords.length + report.failedFiles.length;
      if (failCount > 0) {
        setError(
          `Migrated ${migratedCount} certificate(s), skipped ${skippedCount}, but ${failCount} failed. Check Settings -> Migration for full details.`
        );
      } else {
        setNotice(
          `Synced local certificates cleanly: ${migratedCount} migrated to Supabase, ${skippedCount} already present. Verified ${report.uploadedFiles.length} PDF/thumbnail files.`
        );
      }
    } catch (err) {
      setError(err.message || "Unable to migrate local certificates.");
    } finally {
      setMigratingLocal(false);
    }
  };

  const handleTogglePublish = async (cert) => {
    setError("");
    setNotice("");
    try {
      const nextPublished = cert.isPublished === false;
      await upsertCertificate({ ...cert, isPublished: nextPublished });
      await refreshPortfolioData();
      setNotice(`"${cert.title}" is now ${nextPublished ? "published" : "hidden (unpublished)"}.`);
    } catch (err) {
      setError(err.message || "Failed to toggle publish state.");
    }
  };

  const openCreate = () => {
    setForm({ ...emptyCert, displayOrder: certificates.length + 1 });
    setUploadedMeta(null);
    setError("");
    setEditing("new");
  };

  const openEdit = (cert) => {
    setForm({
      ...emptyCert,
      ...cert,
      issuingOrganization: cert.issuingOrganization || cert.issuer || "",
      issueDate: cert.issueDate || cert.date || "",
      displayOrder: cert.displayOrder ?? 1,
      isPublished: cert.isPublished !== false
    });
    setUploadedMeta(null);
    setError("");
    setEditing(cert.id);
  };

  const handleFileUpload = async (e, kind) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploading(true);
    setUploadProgress(15);
    try {
      const allowedTypes =
        kind === "thumbnail"
          ? ["image/png", "image/jpeg", "image/webp", "image/*", ".png", ".jpg", ".jpeg", ".webp"]
          : [
              "application/pdf",
              "image/png",
              "image/jpeg",
              "image/webp",
              "image/*",
              ".pdf",
              ".png",
              ".jpg",
              ".jpeg",
              ".webp"
            ];

      const res = await uploadCmsFile(
        CMS_BUCKETS.CERTIFICATES,
        file,
        { maxBytes: 15 * 1024 * 1024, allowedTypes },
        (pct) => setUploadProgress(pct)
      );

      if (kind === "thumbnail") {
        setForm((prev) => ({
          ...prev,
          thumbnailUrl: res.fileUrl,
          thumbnailStoragePath: res.storagePath,
          imageFileId: res.fileId || prev.imageFileId,
          image: res.fileUrl || res.fileName
        }));
      } else {
        const isPdf = (res.fileType || "").includes("pdf") || res.fileName.toLowerCase().endsWith(".pdf");
        setUploadedMeta({ name: res.fileName, type: res.fileType, size: res.fileSize });
        setForm((prev) => ({
          ...prev,
          fileUrl: res.fileUrl || res.fileName,
          fileType: res.fileType,
          storagePath: res.storagePath,
          pdfFileId: isPdf ? res.fileId : prev.pdfFileId,
          imageFileId: !isPdf ? res.fileId : prev.imageFileId,
          pdf: res.fileUrl || res.fileName,
          image: !isPdf ? res.fileUrl || res.fileName : prev.image
        }));
      }
    } catch (err) {
      setError(err.message || "Certificate upload failed.");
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
      await upsertCertificate(form);
      await refreshPortfolioData();
      setEditing(null);
      setNotice("Certificate saved to CMS and updated on the public Certifications gallery.");
    } catch (err) {
      setError(err.message || "Failed to save certificate.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setError("");
    try {
      await removeCertificateRecord(deleteTarget);
      setDeleteTarget(null);
      await refreshPortfolioData();
      setNotice("Certificate record and associated storage asset deleted.");
    } catch (err) {
      setError(err.message || "Failed to delete certificate.");
      setDeleteTarget(null);
    }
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
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Upload PDF/PNG/JPG/WEBP certificates, customize descriptions &amp; credential URLs, reorder, publish/unpublish, and preview live.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-[#0B0D0C] border-none cursor-pointer"
          style={{ backgroundColor: "var(--orange-solid)" }}
        >
          <FiPlus /> Add Certificate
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

      {cloudConfigured && localUnmigrated.length > 0 && (
        <div
          className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--orange)" }}
        >
          <div className="text-xs font-mono text-[var(--text-secondary)]">
            <strong className="text-[var(--orange)] block mb-0.5 uppercase">
              {localUnmigrated.length} Local IndexedDB Certificate(s) Merged
            </strong>
            These existing certificates are preserved safely alongside Supabase records. Sync them into cloud Storage &amp; PostgreSQL so visitors on every device see all {certificates.length} certificates.
          </div>
          <button
            type="button"
            disabled={migratingLocal}
            onClick={handleMigrateLocalCertificates}
            className="px-4 py-2 rounded-xl text-xs font-mono font-bold text-[#0B0D0C] border-none cursor-pointer disabled:opacity-50 inline-flex items-center gap-2 flex-shrink-0"
            style={{ backgroundColor: "var(--orange-solid)" }}
          >
            <FiUploadCloud /> {migratingLocal ? "Migrating..." : "Sync Local to Cloud"}
          </button>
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
              {editing === "new" ? "Upload Certificate" : "Edit Certificate"}
            </h2>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-2 rounded-lg bg-transparent border-none text-[var(--text-primary)] cursor-pointer"
              aria-label="Close certificate editor"
            >
              <FiX />
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Certificate Title *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Issuing Organization</label>
              <input
                type="text"
                value={form.issuingOrganization}
                onChange={(e) => setForm({ ...form, issuingOrganization: e.target.value })}
                placeholder="Coursera / Infosys / NPTEL"
                className="w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Category</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="AI, Python, Systems, Java..."
                className="w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Issue Date</label>
              <input
                type="text"
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Credential URL</label>
              <input
                type="url"
                value={form.credentialUrl}
                onChange={(e) => setForm({ ...form, credentialUrl: e.target.value })}
                placeholder="https://coursera.org/verify/..."
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Display Order</label>
              <input
                type="number"
                value={form.displayOrder}
                onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono"
                min={0}
              />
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
                Certificate File (PDF, PNG, JPG, WEBP) *
              </p>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border-neutral)] text-xs font-mono font-bold cursor-pointer">
                <FiUpload className="text-[var(--green)]" /> Upload Certificate
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
                  onChange={(e) => handleFileUpload(e, "primary")}
                  className="sr-only"
                />
              </label>
              {uploadedMeta && (
                <p className="text-xs font-mono text-[var(--green)] truncate">
                  {uploadedMeta.name} ({formatBytes(uploadedMeta.size)})
                </p>
              )}
              {!uploadedMeta && (form.fileUrl || form.pdf || form.image) && (
                <p className="text-xs font-mono text-[var(--text-muted)] truncate">
                  Current: {form.fileUrl || form.pdf || form.image}
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl border border-dashed border-[var(--border-neutral)] space-y-2">
              <p className="text-xs font-mono font-bold uppercase text-[var(--text-muted)]">
                Optional Thumbnail Image (for PDF certificates)
              </p>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border-neutral)] text-xs font-mono font-bold cursor-pointer">
                <FiUpload className="text-[var(--orange)]" /> Upload Thumbnail
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,image/*"
                  onChange={(e) => handleFileUpload(e, "thumbnail")}
                  className="sr-only"
                />
              </label>
              {(form.thumbnailUrl || form.image) && (
                <p className="text-xs font-mono text-[var(--orange)] truncate">
                  Thumbnail: {form.thumbnailUrl || form.image}
                </p>
              )}
            </div>
          </div>

          {uploading && (
            <div className="h-1.5 rounded-full overflow-hidden bg-white/10">
              <div className="h-full bg-[var(--green)]" style={{ width: `${uploadProgress}%` }} />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <label className="flex items-center gap-2 text-xs font-mono cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
              />
              Published on public Certifications gallery
            </label>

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
                {saving ? "Saving..." : "Save Certificate"}
              </button>
            </div>
          </div>
        </form>
      )}

      {certificates.length === 0 ? (
        <div
          className="p-10 rounded-2xl border text-center text-sm font-mono text-[var(--text-muted)]"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          No certificates added yet.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {certificates.map((cert) => (
            <div
              key={cert.id}
              className="rounded-2xl overflow-hidden border flex flex-col justify-between"
              style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
            >
              <div>
                <div className="aspect-video w-full overflow-hidden border-b bg-black/30 relative" style={{ borderColor: "var(--border-neutral)" }}>
                  {cert.thumbnailUrl || cert.image || cert.imageFileId ? (
                    <ResolvedImage
                      src={cert.thumbnailUrl || cert.image}
                      fileId={cert.imageFileId}
                      alt={cert.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                      <FiFileText className="text-2xl text-[var(--orange)] mb-1" />
                      <span className="text-[0.65rem] font-mono uppercase text-[var(--text-muted)]">
                        PDF Document
                      </span>
                    </div>
                  )}
                  <span
                    className="absolute top-2 left-2 px-2 py-0.5 rounded text-[0.6rem] font-mono font-bold uppercase"
                    style={{
                      backgroundColor: cert.source === "cloud" ? "rgba(21,150,92,0.85)" : "rgba(242,140,40,0.85)",
                      color: "#0B0D0C"
                    }}
                  >
                    {cert.source === "cloud" ? "Cloud" : "Local IndexedDB"}
                  </span>
                  {cert.isPublished === false && (
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded text-[0.62rem] font-mono bg-black/80 text-[var(--orange)]">
                      UNPUBLISHED
                    </span>
                  )}
                </div>
                <div className="p-4 space-y-1">
                  <div className="flex items-center justify-between text-[0.65rem] font-mono text-[var(--green)]">
                    <span>{cert.category || "General"}</span>
                    <span className="text-[var(--text-muted)]">#{cert.displayOrder ?? 1}</span>
                  </div>
                  <h3 className="font-bold text-sm line-clamp-2">{cert.title}</h3>
                  <p className="text-xs font-mono text-[var(--text-muted)]">
                    {[cert.issuingOrganization || cert.issuer, cert.issueDate || cert.date].filter(Boolean).join(" • ")}
                  </p>
                </div>
              </div>

              <div className="px-4 py-3 border-t flex items-center justify-between gap-2" style={{ borderColor: "var(--border-neutral)" }}>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewCert(cert)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border-neutral)] text-xs font-mono bg-transparent text-[var(--text-primary)] cursor-pointer inline-flex items-center gap-1"
                  >
                    <FiEye /> Preview
                  </button>
                  {cert.credentialUrl && (
                    <a
                      href={cert.credentialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg border border-[var(--border-neutral)] text-[var(--green)]"
                      aria-label={`Verify ${cert.title}`}
                    >
                      <FiExternalLink />
                    </a>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(cert)}
                    className="p-2 rounded-lg border border-[var(--border-neutral)] bg-transparent text-[var(--text-secondary)] hover:text-[var(--orange)] cursor-pointer"
                    aria-label={cert.isPublished === false ? `Publish ${cert.title}` : `Unpublish ${cert.title}`}
                    title={cert.isPublished === false ? "Publish" : "Unpublish"}
                  >
                    {cert.isPublished === false ? <FiEye /> : <FiEyeOff />}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(cert)}
                    className="p-2 rounded-lg border border-[var(--border-neutral)] bg-transparent text-[var(--text-primary)] cursor-pointer"
                    aria-label={`Edit ${cert.title}`}
                  >
                    <FiEdit2 />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(cert)}
                    className="p-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 bg-transparent cursor-pointer"
                    aria-label={`Delete ${cert.title}`}
                  >
                    <FiTrash2 />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Suspense fallback={null}>
        {previewCert && (
          <CertificateModal
            isOpen={Boolean(previewCert)}
            onClose={() => setPreviewCert(null)}
            pdf={previewCert?.pdf || previewCert?.fileUrl}
            image={previewCert?.image || previewCert?.thumbnailUrl}
            fileId={previewCert?.pdfFileId || previewCert?.imageFileId}
            title={previewCert?.title}
            issuer={previewCert?.issuingOrganization || previewCert?.issuer}
            date={previewCert?.issueDate || previewCert?.date}
          />
        )}
      </Suspense>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Certificate?"
        message={`Remove "${deleteTarget?.title}" from CMS and delete its stored file if no longer referenced?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AdminCertificates;
