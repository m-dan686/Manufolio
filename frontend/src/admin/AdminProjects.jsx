import React, { useState } from "react";
import { FiPlus, FiEdit2, FiTrash2, FiX, FiUpload, FiGithub, FiExternalLink, FiStar } from "react-icons/fi";
import { usePortfolio } from "../context/PortfolioContext";
import { saveProjectRecord, deleteProjectRecord } from "../services/cms/projectService";
import { CMS_BUCKETS, uploadCmsFile } from "../services/cms/storageService";
import ResolvedImage from "../components/ResolvedImage";
import ProjectScreenshotPlaceholder from "../components/ProjectScreenshotPlaceholder";
import ConfirmDialog from "../components/modals/ConfirmDialog";

const emptyForm = {
  id: "",
  title: "",
  category: "Full Stack",
  shortDescription: "",
  description: "",
  technologies: "",
  image: "",
  imageUrl: "",
  imageStoragePath: "",
  imageFileId: "",
  screenshots: [],
  relatedPptId: "",
  pptEmbed: "",
  githubUrl: "",
  liveUrl: "",
  startDate: "",
  completionDate: "",
  projectStatus: "active",
  placeholderTag: "",
  isFeatured: false,
  isPublished: true,
  displayOrder: 1
};

const AdminProjects = () => {
  const { projects, presentations, refreshPortfolioData } = usePortfolio();
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openCreate = () => {
    setForm({ ...emptyForm, displayOrder: projects.length + 1 });
    setError("");
    setEditing("new");
  };

  const openEdit = (project) => {
    const techList = project.technologies || project.tech || [];
    setForm({
      ...emptyForm,
      ...project,
      technologies: Array.isArray(techList) ? techList.join(", ") : "",
      imageUrl: project.imageUrl || project.image || "",
      screenshots: Array.isArray(project.screenshots) ? project.screenshots : [],
      displayOrder: project.displayOrder ?? project.order ?? 1,
      isPublished: project.isPublished !== false
    });
    setError("");
    setEditing(project.id);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const res = await uploadCmsFile(CMS_BUCKETS.PROJECTS, file, {
        maxBytes: 8 * 1024 * 1024,
        allowedTypes: ["image/png", "image/jpeg", "image/webp", "image/*", ".png", ".jpg", ".jpeg", ".webp"]
      });
      setForm((prev) => ({
        ...prev,
        imageFileId: res.fileId || prev.imageFileId,
        imageStoragePath: res.storagePath || prev.imageStoragePath,
        imageUrl: res.fileUrl || res.fileName,
        image: res.fileUrl || res.fileName
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleScreenshotsUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError("");
    setUploading(true);
    try {
      const uploaded = [];
      for (const f of files) {
        const res = await uploadCmsFile(CMS_BUCKETS.PROJECTS, f, {
          maxBytes: 8 * 1024 * 1024,
          allowedTypes: ["image/png", "image/jpeg", "image/webp", "image/*", ".png", ".jpg", ".jpeg", ".webp"]
        });
        uploaded.push({
          name: res.fileName,
          url: res.fileUrl || "",
          storagePath: res.storagePath || "",
          fileId: res.fileId || ""
        });
      }
      setForm((prev) => ({
        ...prev,
        screenshots: [...(prev.screenshots || []), ...uploaded]
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const removeScreenshotAt = (idx) => {
    setForm((prev) => ({
      ...prev,
      screenshots: (prev.screenshots || []).filter((_, i) => i !== idx)
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      await saveProjectRecord({
        ...form,
        tech: form.technologies
      });
      await refreshPortfolioData();
      setEditing(null);
      setNotice("Project saved and synchronized with the public Projects section.");
    } catch (err) {
      setError(err.message || "Failed to save project.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setError("");
    try {
      await deleteProjectRecord(deleteTarget);
      setDeleteTarget(null);
      await refreshPortfolioData();
      setNotice("Project deleted.");
    } catch (err) {
      setError(err.message || "Failed to delete project.");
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
            Project <span className="text-[var(--green)]">Editor</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Add, edit, feature, reorder, publish/unpublish projects, attach screenshots &amp; PPTs, and manage repository links.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-[#0B0D0C] border-none cursor-pointer"
          style={{ backgroundColor: "var(--orange-solid)" }}
        >
          <FiPlus /> Add Project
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
              {editing === "new" ? "Create Project" : "Edit Project"}
            </h2>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-2 rounded-lg bg-transparent border-none text-[var(--text-primary)] cursor-pointer"
              aria-label="Close project editor"
            >
              <FiX />
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Project Title *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Category</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Short Description</label>
            <input
              type="text"
              value={form.shortDescription}
              onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
              placeholder="One-line summary for project cards"
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Full Description *</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm"
              required
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Technologies (comma separated)</label>
              <input
                type="text"
                value={form.technologies}
                onChange={(e) => setForm({ ...form, technologies: e.target.value })}
                placeholder="React, Vite, Spring Boot, MySQL"
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Related CMS Presentation</label>
              <select
                value={form.relatedPptId}
                onChange={(e) => setForm({ ...form, relatedPptId: e.target.value })}
                className="w-full px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {presentations.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">GitHub URL</label>
              <input
                type="url"
                value={form.githubUrl}
                onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
                placeholder="https://github.com/..."
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Live Demo URL</label>
              <input
                type="url"
                value={form.liveUrl}
                onChange={(e) => setForm({ ...form, liveUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Start Date</label>
              <input
                type="text"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                placeholder="Jan 2026"
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Completion Date</label>
              <input
                type="text"
                value={form.completionDate}
                onChange={(e) => setForm({ ...form, completionDate: e.target.value })}
                placeholder="Mar 2026 / Ongoing"
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-dashed border-[var(--border-neutral)] space-y-2">
              <p className="text-xs font-mono uppercase text-[var(--text-muted)]">Primary Thumbnail</p>
              <div className="flex flex-wrap gap-2 items-center">
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border-neutral)] text-xs font-mono font-bold cursor-pointer">
                  <FiUpload className="text-[var(--green)]" /> Upload Cover
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="sr-only" />
                </label>
                {form.imageUrl && (
                  <span className="text-xs font-mono text-[var(--green)] truncate max-w-[200px]">
                    {form.imageUrl}
                  </span>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-dashed border-[var(--border-neutral)] space-y-2">
              <p className="text-xs font-mono uppercase text-[var(--text-muted)]">Additional Screenshots</p>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border-neutral)] text-xs font-mono font-bold cursor-pointer">
                <FiUpload className="text-[var(--orange)]" /> Add Screenshots
                <input type="file" accept="image/*" multiple onChange={handleScreenshotsUpload} className="sr-only" />
              </label>
              {form.screenshots?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {form.screenshots.map((shot, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[0.65rem] font-mono bg-[var(--bg-secondary)] border border-[var(--border-neutral)]"
                    >
                      {shot.name || `Shot ${idx + 1}`}
                      <button
                        type="button"
                        onClick={() => removeScreenshotAt(idx)}
                        className="bg-transparent border-none text-red-400 cursor-pointer p-0"
                        aria-label={`Remove screenshot ${idx + 1}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-mono cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                />
                Published
              </label>
              <label className="flex items-center gap-2 text-xs font-mono cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                />
                Featured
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
                {saving ? "Saving..." : "Save Project"}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {projects.map((project) => {
          const hasImage = Boolean(project.image || project.imageFileId) && project.imageStatus !== "placeholder";
          return (
            <div
              key={project.id}
              className="rounded-2xl overflow-hidden border flex flex-col justify-between"
              style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
            >
              <div>
                <div className="aspect-video w-full overflow-hidden border-b relative" style={{ borderColor: "var(--border-neutral)" }}>
                  {hasImage ? (
                    <ResolvedImage
                      src={project.image}
                      fileId={project.imageFileId}
                      alt={project.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ProjectScreenshotPlaceholder project={project} />
                  )}
                  <div className="absolute top-2 right-2 flex gap-1">
                    {project.isFeatured && (
                      <span className="px-2 py-0.5 rounded text-[0.6rem] font-mono bg-[var(--orange-solid)] text-[#0B0D0C] font-bold inline-flex items-center gap-1">
                        <FiStar /> FEATURED
                      </span>
                    )}
                    {project.isPublished === false && (
                      <span className="px-2 py-0.5 rounded text-[0.6rem] font-mono bg-black/80 text-[var(--orange)]">
                        DRAFT
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-[0.65rem] font-mono">
                    <span className="text-[var(--orange)] uppercase font-bold">{project.category}</span>
                    <span className="text-[var(--text-muted)]">#{project.displayOrder ?? project.order ?? 1}</span>
                  </div>
                  <h3 className="font-bold text-base">{project.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{project.description}</p>
                </div>
              </div>

              <div className="px-4 py-3 border-t flex items-center justify-between gap-2" style={{ borderColor: "var(--border-neutral)" }}>
                <div className="flex items-center gap-2">
                  {project.githubUrl && (
                    <a
                      href={project.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono text-[var(--green)] inline-flex items-center gap-1"
                    >
                      <FiGithub /> Repo
                    </a>
                  )}
                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono text-[var(--orange)] inline-flex items-center gap-1"
                    >
                      <FiExternalLink /> Live
                    </a>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(project)}
                    className="p-2 rounded-lg border border-[var(--border-neutral)] bg-transparent text-[var(--text-primary)] cursor-pointer"
                    aria-label={`Edit ${project.title}`}
                  >
                    <FiEdit2 />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(project)}
                    className="p-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 bg-transparent cursor-pointer"
                    aria-label={`Delete ${project.title}`}
                  >
                    <FiTrash2 />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project?"
        message={`Remove "${deleteTarget?.title}" from CMS? This removes it from the public Projects section immediately.`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AdminProjects;
