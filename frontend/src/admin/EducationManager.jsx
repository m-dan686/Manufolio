import React, { useState } from "react";
import { FiPlus, FiEdit2, FiTrash2, FiSave, FiX } from "react-icons/fi";
import { usePortfolio } from "../context/PortfolioContext";
import { saveEducationEntry, deleteEducationEntry } from "../services/cms/educationService";
import ConfirmDialog from "../components/modals/ConfirmDialog";

const emptyEdu = {
  id: null,
  num: "",
  institution: "",
  degree: "",
  department: "",
  academicYear: "",
  startDate: "",
  endDate: "",
  currentStatus: "",
  cgpa: "",
  metrics: "",
  achievements: "",
  description: "",
  displayOrder: 1,
  isPublished: true
};

const EducationManager = () => {
  const { education, refreshPortfolioData } = usePortfolio();
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyEdu);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openCreate = () => {
    setForm({
      ...emptyEdu,
      num: String(education.length + 1).padStart(2, "0"),
      displayOrder: education.length + 1
    });
    setError("");
    setEditing("new");
  };

  const openEdit = (edu) => {
    setForm({
      id: edu.id,
      num: edu.num || "01",
      institution: edu.institution || "",
      degree: edu.degree || "",
      department: edu.department || "",
      academicYear: edu.academicYear || edu.period || "",
      startDate: edu.startDate || "",
      endDate: edu.endDate || "",
      currentStatus: edu.currentStatus || "",
      cgpa: edu.cgpa || "",
      metrics: edu.metrics || "",
      achievements: edu.achievements || edu.highlight || "",
      description: edu.description || "",
      displayOrder: edu.displayOrder ?? 1,
      isPublished: edu.isPublished !== false
    });
    setError("");
    setEditing(edu.id);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      await saveEducationEntry(form);
      await refreshPortfolioData();
      setEditing(null);
      setNotice("Education record saved and synced with the About section.");
    } catch (err) {
      setError(err.message || "Failed to save education entry.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError("");
    try {
      await deleteEducationEntry(deleteTarget.id);
      await refreshPortfolioData();
      setNotice(`Removed "${deleteTarget.degree}" (${deleteTarget.institution}).`);
    } catch (err) {
      setError(err.message || "Failed to delete education entry.");
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-[var(--orange)]">
            Academic Records
          </span>
          <h1 className="text-3xl font-extrabold mt-1">
            Education <span className="text-[var(--green)]">Manager</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Update institution, CGPA, semester rank, academic year, display order, and publish status directly.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-[#0B0D0C] border-none cursor-pointer"
          style={{ backgroundColor: "var(--orange-solid)" }}
        >
          <FiPlus /> Add Education Entry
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
              {editing === "new" ? "Add Education Entry" : "Edit Education Entry"}
            </h2>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-2 rounded-lg bg-transparent border-none text-[var(--text-primary)] cursor-pointer"
              aria-label="Close education editor"
            >
              <FiX />
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Institution Name *</label>
              <input
                type="text"
                value={form.institution}
                onChange={(e) => setForm({ ...form, institution: e.target.value })}
                className="w-full px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Degree / Program *</label>
              <input
                type="text"
                value={form.degree}
                onChange={(e) => setForm({ ...form, degree: e.target.value })}
                className="w-full px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Department</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Academic Year / Period</label>
              <input
                type="text"
                value={form.academicYear}
                onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                placeholder="2024 – PRESENT"
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Start Date</label>
              <input
                type="text"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                placeholder="2024"
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">End Date / Status</label>
              <input
                type="text"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                placeholder="Present"
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">CGPA / Percentage</label>
              <input
                type="text"
                value={form.cgpa}
                onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
                placeholder="8.70 / 10.00"
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Display Metrics Line</label>
              <input
                type="text"
                value={form.metrics}
                onChange={(e) => setForm({ ...form, metrics: e.target.value })}
                placeholder="CGPA: 8.70 / 10.00 (up to 4th Semester)"
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Academic Achievements</label>
              <input
                type="text"
                value={form.achievements}
                onChange={(e) => setForm({ ...form, achievements: e.target.value })}
                placeholder="3rd Rank in IT Department"
                className="w-full px-3 py-2 text-sm"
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

          <label className="flex items-center gap-2 text-xs font-mono cursor-pointer">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
            />
            Published on public About &rarr; Education section
          </label>

          <div className="flex justify-end gap-3 pt-2">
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
              <FiSave /> {saving ? "Saving..." : "Save Education"}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {education.length === 0 ? (
          <div
            className="p-8 rounded-2xl border text-center text-sm font-mono text-[var(--text-muted)]"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
          >
            No education entries found. Click &ldquo;Add Education Entry&rdquo; to create one.
          </div>
        ) : (
          education.map((edu) => (
            <div
              key={edu.id}
              className="p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[var(--green-soft)] text-[var(--green)]">
                    #{edu.displayOrder ?? edu.num} • {edu.academicYear || edu.period}
                  </span>
                  {edu.isPublished === false && (
                    <span className="text-[0.65rem] font-mono px-2 py-0.5 rounded bg-[var(--orange-soft)] text-[var(--orange)]">
                      UNPUBLISHED
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold">{edu.degree}</h3>
                <p className="text-sm text-[var(--text-secondary)]">
                  {edu.institution} {edu.department ? `• ${edu.department}` : ""}
                </p>
                <p className="text-xs font-mono text-[var(--orange)]">
                  {[edu.metrics || (edu.cgpa ? `CGPA: ${edu.cgpa}` : ""), edu.achievements || edu.highlight]
                    .filter(Boolean)
                    .join("  •  ")}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(edu)}
                  className="px-3 py-2 rounded-xl border border-[var(--border-neutral)] text-xs font-mono font-bold bg-transparent text-[var(--text-primary)] cursor-pointer inline-flex items-center gap-1"
                >
                  <FiEdit2 /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(edu)}
                  className="p-2 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 bg-transparent cursor-pointer"
                  aria-label={`Delete ${edu.degree}`}
                >
                  <FiTrash2 />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Education Entry?"
        message={`Remove "${deleteTarget?.degree}" at "${deleteTarget?.institution}"? This updates the public About section immediately.`}
        confirmLabel="Delete"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default EducationManager;
