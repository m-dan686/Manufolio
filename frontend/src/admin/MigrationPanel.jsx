import React, { useState } from "react";
import { FiDatabase, FiUploadCloud, FiCheckCircle, FiAlertTriangle, FiRefreshCw } from "react-icons/fi";
import {
  inspectIndexedDbMigration,
  runIndexedDbToSupabaseMigration
} from "../services/cms/migrationService";
import { isSupabaseConfigured } from "../services/cms/cmsClient";
import { formatBytes } from "../utils/formatting";

function sumListMap(mapObj) {
  return Object.values(mapObj || {}).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);
}

const MigrationPanel = ({ onMigrationComplete }) => {
  const configured = isSupabaseConfigured();
  const [preview, setPreview] = useState(null);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");

  const handlePreview = async () => {
    setError("");
    setBusy(true);
    try {
      const result = await inspectIndexedDbMigration();
      setPreview(result);
    } catch (err) {
      setError(err.message || "Failed to inspect IndexedDB migration plan.");
    } finally {
      setBusy(false);
    }
  };

  const handleMigrate = async (retryKeys = null) => {
    setError("");
    setBusy(true);
    setProgress({ phase: "Preparing", label: "Checking existing records...", current: 0, total: 1 });
    try {
      const nextReport = await runIndexedDbToSupabaseMigration({
        batchSize: 4,
        retryKeys,
        onProgress: (prog) => setProgress(prog)
      });
      setReport(nextReport);
      setProgress(null);
      await handlePreview();
      if (onMigrationComplete) {
        await onMigrationComplete();
      }
    } catch (err) {
      setError(err.message || "Migration failed.");
      setProgress(null);
    } finally {
      setBusy(false);
    }
  };

  const retryableKeys = report
    ? Array.from(
        new Set([
          ...report.failedRecords.map((f) => f.retryKey),
          ...report.failedFiles.map((f) => f.retryKey)
        ].filter(Boolean))
      )
    : [];

  return (
    <div
      className="rounded-2xl border p-6 space-y-5"
      style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <FiUploadCloud className="text-[var(--orange)]" /> IndexedDB → Supabase Migration
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Idempotent migration transfers local content and binary assets to Supabase PostgreSQL & Storage while preserving all local IndexedDB records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!configured || busy}
            onClick={handlePreview}
            className="px-4 py-2 rounded-xl text-xs font-mono border bg-transparent text-[var(--text-primary)] cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
            style={{ borderColor: "var(--border-neutral)" }}
          >
            <FiDatabase /> Preview Migration
          </button>
          <button
            type="button"
            disabled={!configured || busy}
            onClick={() => handleMigrate(null)}
            className="px-4 py-2 rounded-xl text-xs font-mono font-bold text-[#0B0D0C] border-none cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
            style={{ backgroundColor: "var(--orange-solid)" }}
          >
            <FiUploadCloud /> {busy ? "Migrating..." : "Run Safe Migration"}
          </button>
        </div>
      </div>

      {!configured && (
        <div
          className="p-3.5 rounded-xl border text-xs font-mono"
          style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)", color: "var(--text-secondary)" }}
        >
          Configure Supabase credentials and sign in with a registered administrator account to run cloud migration.
        </div>
      )}

      {error && (
        <div role="alert" className="p-3.5 rounded-xl text-xs font-mono bg-red-500/10 border border-red-500/30 text-red-400">
          {error}
        </div>
      )}

      {progress && (
        <div className="space-y-2 p-4 rounded-xl border" style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}>
          <div className="flex justify-between text-xs font-mono">
            <span className="text-[var(--orange)] font-bold">{progress.phase}</span>
            <span>
              {progress.current} / {progress.total}
            </span>
          </div>
          <div className="w-full h-2 rounded-full overflow-hidden bg-black/30">
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${Math.round((progress.current / Math.max(1, progress.total)) * 100)}%`,
                backgroundColor: "var(--green)"
              }}
            />
          </div>
          <p className="text-[0.7rem] font-mono text-[var(--text-muted)] truncate">{progress.label}</p>
        </div>
      )}

      {preview && (
        <div className="space-y-4">
          <h3 className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Pre-Migration Audit & Duplicate Check
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            {Object.entries(preview.preview).map(([table, info]) => (
              <div
                key={table}
                className="p-3 rounded-xl border"
                style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
              >
                <span className="block text-[0.65rem] uppercase text-[var(--text-muted)]">{table.replace("_", " ")}</span>
                <div className="mt-1 flex items-baseline justify-between">
                  <strong className="text-base text-[var(--text-primary)]">{info.toMigrate}</strong>
                  <span className="text-[0.68rem] text-[var(--text-secondary)]">
                    dup: {info.duplicates}
                  </span>
                </div>
                {typeof info.assetsToUpload === "number" && (
                  <span className="block text-[0.65rem] text-[var(--green)] mt-0.5">
                    assets queued: {info.assetsToUpload}
                  </span>
                )}
              </div>
            ))}
          </div>

          <ul className="text-xs text-[var(--text-secondary)] space-y-1 pl-4 list-disc">
            {preview.compatibilityNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {report && (
        <div
          className="p-5 rounded-xl border space-y-4"
          style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-2 text-[var(--green)]">
              <FiCheckCircle /> Migration Completion Report ({report.durationMs}ms)
            </h3>
            {retryableKeys.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleMigrate(retryableKeys)}
                className="px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-[var(--orange)] text-[#0B0D0C] border-none cursor-pointer inline-flex items-center gap-1.5"
              >
                <FiRefreshCw /> Retry Failed ({retryableKeys.length})
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <div className="p-3 rounded-lg border" style={{ borderColor: "var(--border-neutral)" }}>
              <span className="text-[var(--text-muted)] block text-[0.65rem]">Migrated Records</span>
              <strong className="text-lg text-[var(--green)]">{sumListMap(report.migrated)}</strong>
            </div>
            <div className="p-3 rounded-lg border" style={{ borderColor: "var(--border-neutral)" }}>
              <span className="text-[var(--text-muted)] block text-[0.65rem]">Skipped Duplicates</span>
              <strong className="text-lg text-[var(--orange)]">{sumListMap(report.skippedDuplicates)}</strong>
            </div>
            <div className="p-3 rounded-lg border" style={{ borderColor: "var(--border-neutral)" }}>
              <span className="text-[var(--text-muted)] block text-[0.65rem]">Verified Files</span>
              <strong className="text-lg text-[var(--green)]">{report.uploadedFiles.length}</strong>
            </div>
            <div className="p-3 rounded-lg border" style={{ borderColor: "var(--border-neutral)" }}>
              <span className="text-[var(--text-muted)] block text-[0.65rem]">Failures</span>
              <strong className="text-lg text-red-400">
                {report.failedRecords.length + report.failedFiles.length}
              </strong>
            </div>
          </div>

          {report.uploadedFiles.length > 0 && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-mono uppercase text-[var(--text-muted)]">
                Verified Storage Uploads ({report.uploadedFiles.length})
              </h4>
              <div className="max-h-40 overflow-y-auto space-y-1 text-[0.72rem] font-mono">
                {report.uploadedFiles.map((f) => (
                  <div key={`${f.bucket}/${f.storagePath}`} className="flex justify-between gap-2 text-[var(--text-secondary)]">
                    <span className="truncate">
                      {f.bucket}/{f.storagePath}
                    </span>
                    <span className="text-[var(--green)] flex-shrink-0">{formatBytes(f.sizeBytes)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(report.failedRecords.length > 0 || report.failedFiles.length > 0) && (
            <div className="space-y-1.5 text-xs font-mono text-red-400">
              <h4 className="flex items-center gap-1.5 font-bold">
                <FiAlertTriangle /> Failed / Attention Needed
              </h4>
              {report.failedRecords.map((item, idx) => (
                <p key={`rec-${idx}`}>
                  [{item.entity}] {item.title}: {item.reason}
                </p>
              ))}
              {report.failedFiles.map((file, idx) => (
                <p key={`file-${idx}`}>
                  [File: {file.fileName}] ({file.bucket}): {file.reason}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MigrationPanel;
