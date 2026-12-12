import React, { useState } from "react";
import { FiPlus, FiEdit2, FiTrash2, FiX, FiUpload, FiGithub } from "react-icons/fi";
import { usePortfolio } from "../context/PortfolioContext";
import { saveProject, removeProject } from "../services/contentService";
import { storeUploadedFile } from "../services/fileService";
import ResolvedImage from "../components/ResolvedImage";
import ProjectScreenshotPlaceholder from "../components/ProjectScreenshotPlaceholder";
import ConfirmDialog from "../components/modals/ConfirmDialog";

const emptyForm = {
  id: "",
  title: "",
  category: "Full Stack",
  description: "",
  technologies: "",
  image: "",
  imageFileId: "",
  projectStatus: "active",
  placeholderTag: "",
  pptEmbed: "",
  githubUrl: "",
  liveUrl: ""
};

const AdminProjects = () => {
  const { projects, refreshPortfolioData } = usePortfolio();
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openCreate = () => {
    setForm(emptyForm);
    setError("");
    setEditing("new");
  };

  const openEdit = (project) => {
    const techList = project.technologies || project.tech || [];
    setForm({
      id: project.id,
      title: project.title || "",
      category: project.category || "Software",
      description: project.description || "",
      technologies: Array.isArray(techList) ? techList.join(", ") : "",
      image: project.image || "",
      imageFileId: project.imageFileId || "",
      projectStatus: project.projectStatus || "active",
      placeholderTag: project.placeholderTag || "",
      pptEmbed: project.pptEmbed || "",
      githubUrl: project.githubUrl || "",
      liveUrl: project.liveUrl || ""
    });
    setError("");
    setEditing(project.id);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const stored = await storeUploadedFile(file, {
        maxBytes: 5 * 1024 * 1024,
        allowedTypes: ["image/*"]
      });
      setForm((prev) => ({ ...prev, imageFileId: stored.id, image: stored.name }));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await saveProject({
        ...form,
        tech: form.technologies
      });
      await refreshPortfolioData();
      setEditing(null);
    } catch (err) {
      setError(err.message || "Failed to save project.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    await removeProject(deleteTarget.id);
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
            Project <span className="text-[var(--green)]">Editor</span>
          </h1>
          <p className="text-xs font-mono text-[var(--text-muted)] mt-1">
            Changes persist in IndexedDB and update the public portfolio immediately.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-mono font-bold text-white bg-[var(--green)] border-none cursor-pointer shadow-md"
        >
          <FiPlus /> Add Project
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {projects.map((project) => {
          const techList = project.technologies || project.tech || [];
          const hasImage = Boolean(project.image || project.imageFileId) && project.imageStatus !== "placeholder";
          return (
            <div
              key={project.id}
              className="rounded-2xl border overflow-hidden flex flex-col justify-between"
              style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
            >
              <div>
                <div className="aspect-video overflow-hidden bg-black/30 relative">
                  {hasImage ? (
                    <ResolvedImage
                      src={project.image}
                      fileId={project.imageFileId}
                      alt={project.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ProjectScreenshotPlaceholder project={project} className="h-full" />
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded text-[0.65rem] font-mono bg-black/75 text-white">
                    {project.category || "Software"}
                  </span>
                </div>
                <div className="p-5 space-y-2">
                  <h3 className="text-lg font-bold">{project.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-3">{project.description}</p>
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {techList.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded text-[0.65rem] font-mono font-bold"
                        style={{ backgroundColor: "var(--green-soft)", color: "var(--green)" }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t flex justify-between items-center gap-2" style={{ borderColor: "var(--border-neutral)" }}>
                {project.githubUrl ? (
                  <a
                    href={project.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--green)] hover:underline"
                  >
                    <FiGithub /> Repo
                  </a>
                ) : (
                  <span />
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(project)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold border cursor-pointer bg-transparent"
                    style={{ borderColor: "var(--border-neutral)", color: "var(--text-primary)" }}
                  >
                    <FiEdit2 /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(project)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold text-red-400 bg-red-500/10 border border-red-500/30 cursor-pointer"
                  >
                    <FiTrash2 /> Delete
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {editing !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80" onClick={() => setEditing(null)}>
          <div
            className="w-full max-w-2xl rounded-2xl border p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-xl font-bold">
                {editing === "new" ? "Add Project" : "Edit Project"}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-2 bg-transparent border-none cursor-pointer text-[var(--text-secondary)]"
              >
                <FiX />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl text-xs font-mono text-red-400 bg-red-500/10 border border-red-500/30">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Category</label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Description *</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">
                    Technologies (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.technologies}
                    onChange={(e) => setForm({ ...form, technologies: e.target.value })}
                    placeholder="React, Vite, Spring Boot, MySQL"
                    className="w-full text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Project Status</label>
                  <select
                    value={form.projectStatus}
                    onChange={(e) => setForm({ ...form, projectStatus: e.target.value })}
                    className="w-full text-sm font-mono"
                  >
                    <option value="active">Active</option>
                    <option value="placeholder">Placeholder (Pending Repo)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">GitHub URL</label>
                  <input
                    type="url"
                    value={form.githubUrl}
                    onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
                    placeholder="https://github.com/m-dan686/..."
                    className="w-full text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Live Demo URL (Optional)</label>
                  <input
                    type="url"
                    value={form.liveUrl}
                    onChange={(e) => setForm({ ...form, liveUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">
                    Screenshot Path / URL (leave blank for placeholder)
                  </label>
                  <input
                    type="text"
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value, imageFileId: "" })}
                    placeholder="files/portfolio_images/..."
                    className="w-full text-sm font-mono"
                  />
                </div>
                <div>
                  <label
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-mono font-bold border cursor-pointer w-full justify-center"
                    style={{ borderColor: "var(--green)", color: "var(--green)" }}
                  >
                    <FiUpload /> Upload Screenshot
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>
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
                  {saving ? "Saving..." : "Save Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Project"
        message={`Remove "${deleteTarget?.title || ""}" from your portfolio?`}
        confirmLabel="Delete Project"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AdminProjects;
