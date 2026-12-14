import React, { useState } from "react";
import { FiPlus, FiEdit2, FiTrash2, FiExternalLink, FiX, FiSave } from "react-icons/fi";
import { usePortfolio } from "../context/PortfolioContext";
import {
  LINK_CATEGORIES,
  saveExternalLink,
  deleteExternalLink
} from "../services/cms/linkService";
import ConfirmDialog from "../components/modals/ConfirmDialog";

const emptyLink = {
  id: null,
  title: "",
  url: "",
  description: "",
  category: "GitHub repositories",
  relatedProjectId: "",
  displayOrder: 1,
  isPublished: true
};

const LinksManager = () => {
  const { externalLinks, projects, refreshPortfolioData } = usePortfolio();
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyLink);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openCreate = () => {
    setForm({ ...emptyLink, displayOrder: externalLinks.length + 1 });
    setError("");
    setEditing("new");
  };

  const openEdit = (link) => {
    setForm({ ...emptyLink, ...link });
    setError("");
    setEditing(link.id);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      await saveExternalLink(form);
      await refreshPortfolioData();
      setEditing(null);
      setNotice("External link saved and reflected on the public portfolio.");
    } catch (err) {
      setError(err.message || "Failed to save link.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError("");
    try {
      await deleteExternalLink(deleteTarget.id);
      await refreshPortfolioData();
      setNotice(`Deleted link "${deleteTarget.title}".`);
    } catch (err) {
      setError(err.message || "Failed to delete link.");
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-[var(--orange)]">
            External URLs &amp; Profiles
          </span>
          <h1 className="text-3xl font-extrabold mt-1">
            Links <span className="text-[var(--green)]">Manager</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Manage GitHub repositories, LinkedIn, documentation, live demos, research publications, and credential links dynamically.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-[#0B0D0C] border-none cursor-pointer"
          style={{ backgroundColor: "var(--orange-solid)" }}
        >
          <FiPlus /> Add External Link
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
            <h2 className="text-lg font-bold">{editing === "new" ? "Add External Link" : "Edit Link"}</h2>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-2 rounded-lg bg-transparent border-none text-[var(--text-primary)] cursor-pointer"
              aria-label="Close link editor"
            >
              <FiX />
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Link Title *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-sm"
              >
                {LINK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Destination URL *</label>
              <input
                type="url"
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Associated Project</label>
              <select
                value={form.relatedProjectId}
                onChange={(e) => setForm({ ...form, relatedProjectId: e.target.value })}
                className="w-full px-3 py-2 text-sm"
              >
                <option value="">None (Portfolio-wide link)</option>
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
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-mono cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                />
                Published on public portfolio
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
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[var(--green)] text-white text-xs font-mono font-bold border-none cursor-pointer inline-flex items-center gap-2"
              >
                <FiSave /> {saving ? "Saving..." : "Save Link"}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {externalLinks.length === 0 ? (
          <div
            className="p-8 rounded-2xl border text-center text-sm font-mono text-[var(--text-muted)]"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
          >
            No external links configured yet.
          </div>
        ) : (
          externalLinks.map((link) => {
            const linkedProject = projects.find((p) => String(p.id) === String(link.relatedProjectId));
            return (
              <div
                key={link.id}
                className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[0.65rem] font-mono bg-[var(--green-soft)] text-[var(--green)]">
                      {link.category}
                    </span>
                    <span className="text-[0.65rem] font-mono text-[var(--text-muted)]">
                      #{link.displayOrder ?? 1}
                    </span>
                    {link.isPublished === false && (
                      <span className="text-[0.65rem] font-mono px-2 py-0.5 rounded bg-[var(--orange-soft)] text-[var(--orange)]">
                        HIDDEN
                      </span>
                    )}
                    {linkedProject && (
                      <span className="text-[0.65rem] font-mono text-[var(--orange)]">
                        Project: {linkedProject.title}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-sm truncate">{link.title}</h3>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-mono text-[var(--text-secondary)] hover:text-[var(--orange)] inline-flex items-center gap-1 max-w-full truncate"
                  >
                    <FiExternalLink className="flex-shrink-0" />
                    <span className="truncate">{link.url}</span>
                  </a>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(link)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-neutral)] text-xs font-mono bg-transparent text-[var(--text-primary)] cursor-pointer inline-flex items-center gap-1"
                  >
                    <FiEdit2 /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(link)}
                    className="p-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 bg-transparent cursor-pointer"
                    aria-label={`Delete ${link.title}`}
                  >
                    <FiTrash2 />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete External Link?"
        message={`Remove "${deleteTarget?.title}" (${deleteTarget?.url})?`}
        confirmLabel="Delete"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default LinksManager;
