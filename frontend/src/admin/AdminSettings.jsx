import React, { useEffect, useState, useCallback } from "react";
import { FiSave, FiDownload, FiUpload, FiRefreshCw, FiDatabase, FiTrash2, FiCloud } from "react-icons/fi";
import { usePortfolio } from "../context/PortfolioContext";
import { useTheme } from "../context/ThemeContext";
import { savePortfolioSettings } from "../services/settingsService";
import {
  exportFullBackup,
  restoreFromBackup,
  getStorageOverview,
  resetToDefaultSeed
} from "../services/backupService";
import { getAllStoredFiles, deleteStoredFile } from "../services/fileService";
import { getProviderStatus, verifySupabaseConnection } from "../services/cms/cmsClient";
import ConfirmDialog from "../components/modals/ConfirmDialog";
import MigrationPanel from "./MigrationPanel";
import { formatBytes, formatDateTime } from "../utils/formatting";

const AdminSettings = () => {
  const { settings, refreshPortfolioData } = usePortfolio();
  const { theme, setTheme } = useTheme();
  const providerStatus = getProviderStatus();

  const [form, setForm] = useState(settings);
  const [storageInfo, setStorageInfo] = useState(null);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [supabaseCheck, setSupabaseCheck] = useState(null);
  const [checkingSupabase, setCheckingSupabase] = useState(false);

  const handleVerifySupabase = async () => {
    setErrorMessage("");
    setStatusMessage("");
    setCheckingSupabase(true);
    try {
      const result = await verifySupabaseConnection();
      setSupabaseCheck(result);
    } catch {
      setSupabaseCheck({
        ok: false,
        status: "connection_failure",
        label: "Connection failure.",
        message: "Unable to verify Supabase connection."
      });
    } finally {
      setCheckingSupabase(false);
    }
  };
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [pendingRestore, setPendingRestore] = useState(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const loadStorage = useCallback(async () => {
    try {
      const [overview, files] = await Promise.all([
        getStorageOverview(),
        getAllStoredFiles()
      ]);
      setStorageInfo(overview);
      setUploadedFiles(files);
    } catch (err) {
      console.error("Failed to inspect IndexedDB storage:", err);
    }
  }, []);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    loadStorage();
  }, [loadStorage]);

  const handleSocialChange = (index, url) => {
    const nextSocials = (form.socialLinks || []).map((item, idx) =>
      idx === index ? { ...item, url } : item
    );
    setForm({ ...form, socialLinks: nextSocials });
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setStatusMessage("");
    setErrorMessage("");
    try {
      await savePortfolioSettings(form);
      await refreshPortfolioData();
      setStatusMessage("Portfolio settings saved to IndexedDB.");
    } catch (err) {
      setErrorMessage(err.message || "Failed to save settings.");
    }
  };

  const handleExport = async () => {
    setErrorMessage("");
    const backup = await exportFullBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `manufolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage("Backup exported as JSON.");
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage("");
    setStatusMessage("");
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      setPendingRestore(parsed);
    } catch {
      setErrorMessage("Selected file is not valid JSON.");
    } finally {
      e.target.value = "";
    }
  };

  const confirmRestore = async () => {
    if (!pendingRestore) return;
    try {
      const result = await restoreFromBackup(pendingRestore);
      if (pendingRestore.preferences?.theme) {
        setTheme(pendingRestore.preferences.theme);
      }
      await refreshPortfolioData();
      await loadStorage();
      setStatusMessage(
        `Backup restored (${result.counts.projects} projects, ${result.counts.certificates} certificates, ${result.counts.messages} messages).`
      );
    } catch (err) {
      setErrorMessage(err.message || "Backup restoration failed.");
    } finally {
      setPendingRestore(null);
    }
  };

  const confirmFactoryReset = async () => {
    await resetToDefaultSeed({ includeMessages: false });
    await refreshPortfolioData();
    await loadStorage();
    setConfirmResetOpen(false);
    setStatusMessage("Portfolio content reset to factory defaults (messages preserved).");
  };

  const handleDeleteFile = async (fileId) => {
    await deleteStoredFile(fileId);
    await loadStorage();
    setStatusMessage("Uploaded file removed from IndexedDB.");
  };

  return (
    <div className="space-y-8">
      <header>
        <span className="text-xs font-mono uppercase tracking-widest text-[var(--orange)]">
          Configuration & Reliability
        </span>
        <h1 className="text-3xl font-extrabold mt-1">
          Settings & <span className="text-[var(--green)]">Storage</span>
        </h1>
      </header>

      {statusMessage && (
        <div className="p-3.5 rounded-xl text-xs font-mono border border-[var(--green)] bg-[var(--green-soft)] text-[var(--green)]">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="p-3.5 rounded-xl text-xs font-mono border border-red-500/40 bg-red-500/10 text-red-400">
          {errorMessage}
        </div>
      )}

      {/* Cloud CMS Provider Status */}
      <MigrationPanel onMigrationComplete={refreshPortfolioData} />

      <div
        className="rounded-2xl border p-6 space-y-3"
        style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <FiCloud className="text-[var(--green)]" /> Shared CMS Provider
          </h2>
          <span
            className="px-2.5 py-0.5 rounded text-[0.65rem] font-mono font-bold uppercase"
            style={{
              backgroundColor:
                supabaseCheck && !supabaseCheck.ok
                  ? "rgba(239, 68, 68, 0.14)"
                  : providerStatus.supabaseConfigured
                  ? "var(--green-soft)"
                  : "var(--orange-soft)",
              color:
                supabaseCheck && !supabaseCheck.ok
                  ? "#f87171"
                  : providerStatus.supabaseConfigured
                  ? "var(--green)"
                  : "var(--orange)"
            }}
          >
            {supabaseCheck ? supabaseCheck.label : providerStatus.supabaseLabel}
          </span>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {supabaseCheck
            ? supabaseCheck.message
            : providerStatus.supabaseConfigured
            ? "Supabase credentials detected. Run connection verification to confirm database connectivity while preserving IndexedDB fallback."
            : `${providerStatus.supabaseMessage} Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local to enable shared cloud CMS.`}
        </p>
        <div className="pt-1 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={checkingSupabase}
            onClick={handleVerifySupabase}
            className="px-4 py-2 rounded-xl text-xs font-mono font-bold text-[#0B0D0C] border-none cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: "var(--green)" }}
          >
            {checkingSupabase ? "Checking..." : "Verify Supabase Connection"}
          </button>
          <span className="text-[0.68rem] font-mono text-[var(--text-muted)]">
            Storage fallback: IndexedDB active
          </span>
        </div>
      </div>

      {/* Portfolio Identity & Contact Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border p-6 space-y-5"
        style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Portfolio Identity & Contact Details</h2>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span>Theme (localStorage):</span>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono"
            >
              <option value="dark">Dark Mode</option>
              <option value="light">Light Mode</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Owner Name</label>
            <input
              type="text"
              value={form.ownerName || ""}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              className="w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Brand Name</label>
            <input
              type="text"
              value={form.brandName || ""}
              onChange={(e) => setForm({ ...form, brandName: e.target.value })}
              className="w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Role Title</label>
            <input
              type="text"
              value={form.roleTitle || ""}
              onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
              className="w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Location</label>
            <input
              type="text"
              value={form.location || ""}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Contact Email</label>
            <input
              type="email"
              value={form.email || ""}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Phone</label>
            <input
              type="text"
              value={form.phone || ""}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full text-sm font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Hero Summary</label>
          <textarea
            rows={3}
            value={form.heroSummary || ""}
            onChange={(e) => setForm({ ...form, heroSummary: e.target.value })}
            className="w-full text-sm"
          />
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-mono uppercase text-[var(--orange)] font-bold">Social Links</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(form.socialLinks || []).map((social, idx) => (
              <div key={social.name} className="flex items-center gap-2">
                <span className="text-xs font-mono w-24 text-[var(--text-muted)]">{social.name}</span>
                <input
                  type="url"
                  value={social.url}
                  onChange={(e) => handleSocialChange(idx, e.target.value)}
                  className="flex-1 text-xs font-mono"
                />
              </div>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-mono font-bold text-white bg-[var(--green)] border-none cursor-pointer"
        >
          <FiSave /> Save Portfolio Settings
        </button>
      </form>

      {/* Storage Overview & Backup / Restore */}
      <MigrationPanel onMigrationComplete={refreshPortfolioData} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div
          className="rounded-2xl border p-6 space-y-4"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <FiDatabase className="text-[var(--green)]" /> IndexedDB Storage
            </h2>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {storageInfo ? `${storageInfo.database} v${storageInfo.version}` : "Loading..."}
            </span>
          </div>

          {storageInfo && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {Object.entries(storageInfo.counts).map(([store, count]) => (
                <div
                  key={store}
                  className="p-3 rounded-xl border"
                  style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
                >
                  <span className="text-[0.65rem] font-mono uppercase text-[var(--text-muted)] block">{store}</span>
                  <span className="text-xl font-extrabold text-[var(--green)]">{count}</span>
                </div>
              ))}
            </div>
          )}

          <div className="text-xs font-mono text-[var(--text-secondary)] space-y-1 pt-2">
            <div>Uploaded Files Size: {formatBytes(storageInfo?.uploadedFilesBytes || 0)}</div>
            {storageInfo?.usageBytes !== null && storageInfo?.usageBytes !== undefined && (
              <div>
                Browser Origin Usage: {formatBytes(storageInfo.usageBytes)} / {formatBytes(storageInfo.quotaBytes)}
              </div>
            )}
          </div>
        </div>

        <div
          className="rounded-2xl border p-6 space-y-4"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <h2 className="text-lg font-bold">Backup, Restore & Recovery</h2>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Export all IndexedDB stores (messages, projects, certificates, downloads, uploaded files, settings) into a portable JSON archive or restore from a previous backup.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-white bg-[var(--green)] border-none cursor-pointer"
            >
              <FiDownload /> Export Backup (.json)
            </button>

            <label
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold border cursor-pointer"
              style={{ borderColor: "var(--orange)", color: "var(--orange)" }}
            >
              <FiUpload /> Restore Backup
              <input type="file" accept="application/json,.json" onChange={handleImportFile} className="hidden" />
            </label>

            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-red-400 bg-red-500/10 border border-red-500/30 cursor-pointer"
            >
              <FiRefreshCw /> Reset Content Defaults
            </button>
          </div>
        </div>
      </div>

      {/* Uploaded Files List */}
      <div
        className="rounded-2xl border p-6 space-y-4"
        style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
      >
        <h2 className="text-lg font-bold">Uploaded Binary Files in IndexedDB ({uploadedFiles.length})</h2>
        {uploadedFiles.length === 0 ? (
          <p className="text-xs font-mono text-[var(--text-muted)]">
            No custom uploaded files stored in IndexedDB yet. Static portfolio assets are served from public/files/.
          </p>
        ) : (
          <div className="space-y-2.5">
            {uploadedFiles.map((file) => (
              <div
                key={file.id}
                className="p-3 rounded-xl border flex items-center justify-between gap-4"
                style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{file.name}</p>
                  <p className="text-[0.65rem] font-mono text-[var(--text-muted)]">
                    {file.mimeType} • {formatBytes(file.size)} • {formatDateTime(file.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteFile(file.id)}
                  className="p-2 rounded-lg text-red-400 bg-red-500/10 border border-red-500/30 cursor-pointer"
                  aria-label={`Delete uploaded file ${file.name}`}
                >
                  <FiTrash2 />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingRestore)}
        title="Restore Backup"
        message="Restoring this backup will overwrite your current IndexedDB records with the imported JSON data. Continue?"
        confirmLabel="Restore Data"
        danger={false}
        onConfirm={confirmRestore}
        onCancel={() => setPendingRestore(null)}
      />

      <ConfirmDialog
        isOpen={confirmResetOpen}
        title="Reset Portfolio Content"
        message="Reset projects, certificates, downloads, About content, and settings back to the initial defaults? Existing contact messages will be kept."
        confirmLabel="Reset Defaults"
        onConfirm={confirmFactoryReset}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};

export default AdminSettings;
