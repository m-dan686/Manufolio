import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  FiMessageCircle,
  FiEye,
  FiRefreshCw,
  FiDownload,
  FiFolder,
  FiAward,
  FiFileText,
  FiBookOpen,
  FiMonitor,
  FiImage,
  FiLink,
  FiCheckSquare
} from "react-icons/fi";
import { getCmsDashboardStats, markAllCmsMessagesRead } from "../services/cms/messageService";
import { isSupabaseConfigured } from "../services/cms/cmsClient";
import { exportFullBackup } from "../services/backupService";
import { usePortfolio } from "../context/PortfolioContext";
import { formatDateTime } from "../utils/formatting";

const StatCard = ({ label, value, subtext, icon, accentColor, to }) => {
  const inner = (
    <div
      className="rounded-2xl p-5 border transition-colors hover:border-[var(--orange)]"
      style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
    >
      <div className="flex justify-between items-start gap-4">
        <div className="min-w-0">
          <p className="text-[0.7rem] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-1">
            {label}
          </p>
          <h3 className="text-2xl font-extrabold truncate">{value ?? "—"}</h3>
          {subtext && (
            <p className="text-[0.68rem] font-mono text-[var(--text-secondary)] mt-1 truncate">
              {subtext}
            </p>
          )}
        </div>
        <div
          className="p-2.5 rounded-xl text-lg flex-shrink-0"
          style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
        >
          {icon}
        </div>
      </div>
    </div>
  );

  return to ? <Link to={to}>{inner}</Link> : inner;
};

const AdminDashboard = () => {
  const { projects, certificates, galleryItems, education, presentations, activeResume, externalLinks } = usePortfolio();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusNotice, setStatusNotice] = useState("");
  const cloudMode = isSupabaseConfigured();

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCmsDashboardStats();
      setStats(data);
    } catch (e) {
      console.error("Failed to load stats:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleMarkAll = async () => {
    const count = await markAllCmsMessagesRead();
    setStatusNotice(count > 0 ? `Marked ${count} message(s) as read.` : "All messages are already read.");
    await loadStats();
  };

  const handleExportBackup = async () => {
    const backup = await exportFullBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `manufolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusNotice("JSON backup exported.");
  };

  const recentChanges = [
    ...projects.slice(0, 3).map((p) => ({ kind: "Project", title: p.title, date: p.updatedAt || p.createdAt })),
    ...certificates.slice(0, 3).map((c) => ({ kind: "Certificate", title: c.title, date: c.updatedAt || c.createdAt })),
    ...presentations.slice(0, 2).map((pr) => ({ kind: "Presentation", title: pr.title, date: pr.uploadedAt }))
  ]
    .filter((item) => item.date)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  const maxTrend = Math.max(1, ...(stats?.dailyTrend || []).map((d) => d.count));

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-[var(--orange)]">
            {cloudMode ? "Supabase Cloud CMS Analytics" : "Local Browser Analytics"}
          </span>
          <h1 className="text-3xl font-extrabold mt-1">
            Dashboard <span className="text-[var(--green)]">Overview</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Live metrics computed directly from your {cloudMode ? "Supabase PostgreSQL" : "IndexedDB"} records.
          </p>
        </div>

        <button
          type="button"
          onClick={loadStats}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold border cursor-pointer bg-transparent"
          style={{ borderColor: "var(--border-neutral)", color: "var(--text-primary)" }}
        >
          <FiRefreshCw className={loading ? "animate-spin" : ""} /> Refresh Stats
        </button>
      </header>

      {statusNotice && (
        <div className="p-3.5 rounded-xl text-xs font-mono border border-[var(--green)] bg-[var(--green-soft)] text-[var(--green)]">
          {statusNotice}
        </div>
      )}

      {/* Core CMS Counts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Certificates"
          value={certificates.length}
          to="/admin/certificates"
          icon={<FiAward />}
          accentColor="#15965C"
        />
        <StatCard
          label="Projects"
          value={projects.length}
          to="/admin/projects"
          icon={<FiFolder />}
          accentColor="#F28C28"
        />
        <StatCard
          label="Education Entries"
          value={education.length}
          to="/admin/education"
          icon={<FiBookOpen />}
          accentColor="#15965C"
        />
        <StatCard
          label="Presentations"
          value={presentations.length}
          to="/admin/presentations"
          icon={<FiMonitor />}
          accentColor="#F28C28"
        />
        <StatCard
          label="Event Gallery"
          value={galleryItems.length}
          subtext={`Published: ${galleryItems.filter((g) => g.isPublished).length}`}
          to="/admin/gallery"
          icon={<FiImage />}
          accentColor="#15965C"
        />
      </div>

      {/* Resume, Messages, Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active Resume"
          value={activeResume?.version || "v1.0"}
          subtext={activeResume?.fileName || "Manu Anandan G - Resume.pdf"}
          to="/admin/resume"
          icon={<FiFileText />}
          accentColor="#F28C28"
        />
        <StatCard
          label="Total Messages"
          value={stats?.totalMessages}
          subtext={`Today: ${stats?.todayMessages ?? 0}`}
          to="/admin/messages"
          icon={<FiMessageCircle />}
          accentColor="#15965C"
        />
        <StatCard
          label="Unread Messages"
          value={stats?.unreadMessages}
          subtext={`Week: ${stats?.thisWeekMessages ?? 0}`}
          to="/admin/messages"
          icon={<FiEye />}
          accentColor="#F28C28"
        />
        <StatCard
          label="External Links"
          value={externalLinks.length}
          to="/admin/links"
          icon={<FiLink />}
          accentColor="#15965C"
        />
      </div>

      {/* Trends & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div
          className="lg:col-span-2 rounded-2xl p-6 border space-y-5"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">7-Day Contact Activity</h3>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              This Month: {stats?.thisMonthMessages ?? 0}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-36 pt-4">
            {(stats?.dailyTrend || []).map((day) => {
              const heightPct = Math.max(8, Math.round((day.count / maxTrend) * 100));
              return (
                <div key={day.date} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[0.65rem] font-mono text-[var(--text-muted)]">{day.count}</span>
                  <div
                    className="w-full max-w-[36px] rounded-t-lg transition-all duration-300"
                    style={{
                      height: `${heightPct}%`,
                      backgroundColor: day.count > 0 ? "var(--green)" : "var(--border-neutral)"
                    }}
                    title={`${day.date}: ${day.count} messages`}
                  />
                  <span className="text-[0.65rem] font-mono text-[var(--text-secondary)]">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div
          className="rounded-2xl p-6 border space-y-2.5"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <h3 className="text-lg font-bold mb-2">Quick Actions</h3>
          <Link
            to="/admin/certificates"
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border border-transparent hover:border-[var(--border-neutral)] hover:bg-white/5 transition-colors text-sm font-medium"
          >
            <FiAward className="text-[var(--green)]" /> Upload Certificate
          </Link>
          <Link
            to="/admin/resume"
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border border-transparent hover:border-[var(--border-neutral)] hover:bg-white/5 transition-colors text-sm font-medium"
          >
            <FiFileText className="text-[var(--orange)]" /> Manage Resume Versions
          </Link>
          <button
            type="button"
            onClick={handleMarkAll}
            className="w-full text-left flex items-center gap-3 px-4 py-2.5 rounded-xl border border-transparent hover:border-[var(--border-neutral)] hover:bg-white/5 transition-colors text-sm font-medium bg-transparent cursor-pointer text-[var(--text-primary)]"
          >
            <FiCheckSquare className="text-[var(--green)]" /> Mark All Messages Read
          </button>
          <button
            type="button"
            onClick={handleExportBackup}
            className="w-full text-left flex items-center gap-3 px-4 py-2.5 rounded-xl border border-transparent hover:border-[var(--border-neutral)] hover:bg-white/5 transition-colors text-sm font-medium bg-transparent cursor-pointer text-[var(--text-primary)]"
          >
            <FiDownload className="text-[var(--orange)]" /> Export JSON Backup
          </button>
        </div>
      </div>

      {/* Latest Uploads & Recent Messages */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div
          className="rounded-2xl p-6 border space-y-4"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <h3 className="text-lg font-bold">Recent Content Updates</h3>
          {recentChanges.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] font-mono py-3">
              Recent edits to projects, certificates, and presentations will appear here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentChanges.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border flex items-center justify-between gap-2"
                  style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
                >
                  <div className="min-w-0">
                    <span className="text-[0.65rem] font-mono uppercase text-[var(--green)] block">
                      {item.kind}
                    </span>
                    <span className="text-sm font-bold truncate block">{item.title}</span>
                  </div>
                  <span className="text-[0.65rem] font-mono text-[var(--orange)] flex-shrink-0">
                    {formatDateTime(item.date)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          className="rounded-2xl p-6 border space-y-4"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">Recent Messages</h3>
            <Link to="/admin/messages" className="text-xs font-mono text-[var(--green)] hover:underline">
              Open Inbox →
            </Link>
          </div>

          {!stats?.recentMessages?.length ? (
            <p className="text-sm text-[var(--text-muted)] font-mono py-3">
              No contact messages stored yet. Submissions from the Contact form appear here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {stats.recentMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${msg.isRead ? "bg-[var(--text-muted)]" : "bg-[var(--green)]"}`} />
                      <span className="font-bold text-sm truncate">{msg.name}</span>
                      <span className="text-xs font-mono text-[var(--text-muted)] truncate">{msg.email}</span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate mt-1">
                      {msg.subject ? `[${msg.subject}] ` : ""}{msg.message}
                    </p>
                  </div>
                  <span className="text-[0.65rem] font-mono text-[var(--orange)] flex-shrink-0">
                    {formatDateTime(msg.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
