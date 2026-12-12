import React, { useEffect, useState } from "react";
import { FiPlus, FiTrash2, FiUpload, FiDownload, FiSave, FiLock, FiUnlock } from "react-icons/fi";
import { usePortfolio } from "../context/PortfolioContext";
import {
  saveDownloadResource,
  removeDownloadResource,
  saveAboutContent
} from "../services/contentService";
import { storeUploadedFile, triggerResourceDownload } from "../services/fileService";
import ConfirmDialog from "../components/modals/ConfirmDialog";

const emptyDownload = {
  title: "",
  name: "",
  filePath: "",
  fileId: "",
  category: "Document",
  protected: false
};

const AdminContent = () => {
  const { downloads, about, refreshPortfolioData } = usePortfolio();
  const [activeTab, setActiveTab] = useState("downloads");

  // Downloads state
  const [dlForm, setDlForm] = useState(emptyDownload);
  const [dlError, setDlError] = useState("");
  const [dlSuccess, setDlSuccess] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  // About state
  const [careerObjective, setCareerObjective] = useState(about.careerObjective || "");
  const [educationList, setEducationList] = useState(about.educationData || []);
  const [aboutSaved, setAboutSaved] = useState("");

  useEffect(() => {
    setCareerObjective(about.careerObjective || "");
    setEducationList(about.educationData || []);
  }, [about]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDlError("");
    try {
      const stored = await storeUploadedFile(file, { maxBytes: 15 * 1024 * 1024 });
      setDlForm((prev) => ({
        ...prev,
        fileId: stored.id,
        name: prev.name || stored.name,
        title: prev.title || stored.name.replace(/\.[^/.]+$/, ""),
        filePath: stored.name
      }));
    } catch (err) {
      setDlError(err.message);
    }
  };

  const handleAddDownload = async (e) => {
    e.preventDefault();
    setDlError("");
    setDlSuccess("");
    try {
      await saveDownloadResource(dlForm);
      setDlForm(emptyDownload);
      setDlSuccess("Downloadable resource saved to IndexedDB.");
      await refreshPortfolioData();
    } catch (err) {
      setDlError(err.message);
    }
  };

  const confirmDeleteDownload = async () => {
    if (!deleteTarget) return;
    await removeDownloadResource(deleteTarget.id);
    setDeleteTarget(null);
    await refreshPortfolioData();
  };

  const handleEducationChange = (index, field, value) => {
    setEducationList((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleAddEducation = () => {
    setEducationList((prev) => [
      ...prev,
      {
        num: String(prev.length + 1).padStart(2, "0"),
        period: "2026",
        degree: "",
        institution: "",
        metrics: "",
        highlight: ""
      }
    ]);
  };

  const handleRemoveEducation = (index) => {
    setEducationList((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveAbout = async (e) => {
    e.preventDefault();
    setAboutSaved("");
    await saveAboutContent({
      ...about,
      careerObjective: careerObjective.trim(),
      educationData: educationList
    });
    await refreshPortfolioData();
    setAboutSaved("About section content updated in IndexedDB.");
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-[var(--orange)]">
            Content Management
          </span>
          <h1 className="text-3xl font-extrabold mt-1">
            Downloads & <span className="text-[var(--green)]">About</span>
          </h1>
        </div>

        <div className="flex gap-2">
          {[
            { id: "downloads", label: "Downloadable Files" },
            { id: "about", label: "About Section" }
          ].map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setActiveTab(tabItem.id)}
              className="px-4 py-2 rounded-xl text-xs font-mono font-bold cursor-pointer"
              style={{
                backgroundColor: activeTab === tabItem.id ? "var(--green)" : "var(--card-bg)",
                color: activeTab === tabItem.id ? "#ffffff" : "var(--text-secondary)",
                border: `1.5px solid ${activeTab === tabItem.id ? "var(--green)" : "var(--card-border)"}`
              }}
            >
              {tabItem.label}
            </button>
          ))}
        </div>
      </header>

      {activeTab === "downloads" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddDownload}
            className="lg:col-span-5 rounded-2xl border p-6 space-y-4 h-fit"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
          >
            <h3 className="text-lg font-bold">Add Downloadable Resource</h3>
            {dlError && <p className="text-xs font-mono text-red-400">{dlError}</p>}
            {dlSuccess && <p className="text-xs font-mono text-[var(--green)]">{dlSuccess}</p>}

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Display Title *</label>
              <input
                type="text"
                value={dlForm.title}
                onChange={(e) => setDlForm({ ...dlForm, title: e.target.value })}
                placeholder="Semester 5 Marksheet"
                className="w-full text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">File Name *</label>
              <input
                type="text"
                value={dlForm.name}
                onChange={(e) => setDlForm({ ...dlForm, name: e.target.value })}
                placeholder="sem5-marksheet.pdf"
                className="w-full text-sm font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Static Path (or upload below)</label>
              <input
                type="text"
                value={dlForm.filePath}
                onChange={(e) => setDlForm({ ...dlForm, filePath: e.target.value, fileId: "" })}
                placeholder="files/academics/..."
                className="w-full text-sm font-mono"
              />
            </div>

            <label
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border text-xs font-mono font-bold cursor-pointer"
              style={{ borderColor: "var(--green)", color: "var(--green)" }}
            >
              <FiUpload /> Upload File to IndexedDB
              <input type="file" onChange={handleFileUpload} className="hidden" />
            </label>

            <label className="flex items-center gap-2.5 text-xs font-mono cursor-pointer">
              <input
                type="checkbox"
                checked={dlForm.protected}
                onChange={(e) => setDlForm({ ...dlForm, protected: e.target.checked })}
              />
              Enable client-side convenience passkey prompt
            </label>

            <button
              type="submit"
              className="w-full py-3 rounded-xl text-xs font-mono font-bold text-white bg-[var(--green)] border-none cursor-pointer flex items-center justify-center gap-2"
            >
              <FiPlus /> Save Resource
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {downloads.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl border flex items-center justify-between gap-4"
                style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm truncate">{item.title}</h4>
                    {item.protected ? (
                      <span className="inline-flex items-center gap-1 text-[0.65rem] font-mono px-2 py-0.5 rounded bg-[var(--orange-soft)] text-[var(--orange)]">
                        <FiLock /> Passkey
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[0.65rem] font-mono px-2 py-0.5 rounded bg-[var(--green-soft)] text-[var(--green)]">
                        <FiUnlock /> Public
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-mono text-[var(--text-muted)] truncate mt-0.5">{item.name}</p>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => triggerResourceDownload(item)}
                    className="p-2 rounded-lg border bg-transparent cursor-pointer text-[var(--green)]"
                    style={{ borderColor: "var(--border-neutral)" }}
                    title="Download"
                  >
                    <FiDownload />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="p-2 rounded-lg text-red-400 bg-red-500/10 border border-red-500/30 cursor-pointer"
                    title="Remove"
                  >
                    <FiTrash2 />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "about" && (
        <form onSubmit={handleSaveAbout} className="space-y-6">
          {aboutSaved && (
            <div className="p-3.5 rounded-xl text-xs font-mono border border-[var(--green)] bg-[var(--green-soft)] text-[var(--green)]">
              {aboutSaved}
            </div>
          )}

          <div
            className="rounded-2xl border p-6 space-y-3"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
          >
            <label className="block text-xs font-mono uppercase text-[var(--orange)] font-bold">
              Career Objective
            </label>
            <textarea
              rows={4}
              value={careerObjective}
              onChange={(e) => setCareerObjective(e.target.value)}
              className="w-full text-sm leading-relaxed"
            />
          </div>

          <div
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Education Timeline</h3>
              <button
                type="button"
                onClick={handleAddEducation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold text-white bg-[var(--orange)] border-none cursor-pointer"
              >
                <FiPlus /> Add Entry
              </button>
            </div>

            <div className="space-y-4">
              {educationList.map((edu, index) => (
                <div
                  key={index}
                  className="p-4 rounded-xl border space-y-3"
                  style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
                >
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-mono font-bold text-[var(--green)]">Entry #{index + 1}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveEducation(index)}
                      className="text-xs font-mono text-red-400 bg-transparent border-none cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={edu.period}
                      onChange={(e) => handleEducationChange(index, "period", e.target.value)}
                      placeholder="Period (e.g. 2024 – PRESENT)"
                      className="w-full text-xs font-mono"
                    />
                    <input
                      type="text"
                      value={edu.degree}
                      onChange={(e) => handleEducationChange(index, "degree", e.target.value)}
                      placeholder="Degree"
                      className="w-full text-xs"
                    />
                    <input
                      type="text"
                      value={edu.institution}
                      onChange={(e) => handleEducationChange(index, "institution", e.target.value)}
                      placeholder="Institution"
                      className="w-full text-xs"
                    />
                    <input
                      type="text"
                      value={edu.metrics}
                      onChange={(e) => handleEducationChange(index, "metrics", e.target.value)}
                      placeholder="Metrics / CGPA"
                      className="w-full text-xs font-mono"
                    />
                  </div>
                  <input
                    type="text"
                    value={edu.highlight}
                    onChange={(e) => handleEducationChange(index, "highlight", e.target.value)}
                    placeholder="Highlight"
                    className="w-full text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-mono font-bold text-white bg-[var(--green)] border-none cursor-pointer shadow-md"
          >
            <FiSave /> Save About Content
          </button>
        </form>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Downloadable Resource"
        message={`Remove "${deleteTarget?.title || ""}" from the downloads list?`}
        confirmLabel="Delete Resource"
        onConfirm={confirmDeleteDownload}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AdminContent;
