import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  FiMessageCircle,
  FiEye,
  FiCalendar,
  FiTrendingUp,
  FiCheckSquare,
  FiRefreshCw,
  FiDownload,
  FiFolder,
  FiAward,
  FiFileText
} from "react-icons/fi";
import { getDashboardStats, markAllAsRead } from "../services/messageService";
import { exportFullBackup } from "../services/backupService";
import { usePortfolio } from "../context/PortfolioContext";
import { formatDateTime } from "../utils/formatting";

const StatCard = ({ label, value, icon, accentColor }) => (
  <div
    className="rounded-2xl p-6 border transition-all hover:-translate-y-0.5 shadow-md"
    style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
  >
    <div className="flex justify-between items-start gap-4">
      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)] mb-1">
          {label}
        </p>
        <h3 className="text-3xl font-extrabold">{value ?? "—"}</h3>
      </div>
      <div
        className="p-3 rounded-xl text-xl"
        style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
      >
        {icon}
      </div>
    </div>
  </div>
);

const AdminDashboard = () => {
  const { projects, certificates, downloads } = usePortfolio();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusNotice, setStatusNotice] = useState("");

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getDashboardStats();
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
    const count = await markAllAsRead();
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
    setStatusNotice("Full IndexedDB backup exported.");
  };

  const maxTrend = Math.max(1, ...(stats?.dailyTrend || []).map((d) => d.count));

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-[var(--orange)]">
            Local Browser Analytics
          </span>
          <h1 className="text-3xl font-extrabold mt-1">
            Dashboard <span className="text-[var(--green)]">Overview</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Computed in real time from local IndexedDB records.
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

      {/* Message Analytics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <StatCard label="Total Messages" value={stats?.totalMessages} icon={<FiMessageCircle />} accentColor="#1F9D55" />
        <StatCard label="Unread Messages" value={stats?.unreadMessages} icon={<FiEye />} accentColor="#FF7A00" />
        <StatCard label="Today" value={stats?.todayMessages} icon={<FiCalendar />} accentColor="#3b82f6" />
        <StatCard label="This Week" value={stats?.thisWeekMessages} icon={<FiTrendingUp />} accentColor="#a855f7" />
      </div>

      {/* Content Counts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Link
          to="/admin/projects"
          className="p-5 rounded-2xl border flex items-center justify-between hover:border-[var(--orange)] transition-colors"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <div>
            <span className="text-xs font-mono text-[var(--text-muted)] uppercase">Projects</span>
            <p className="text-2xl font-extrabold mt-1">{projects.length}</p>
          </div>
          <FiFolder className="text-2xl text-[var(--orange)]" />
        </Link>

        <Link
          to="/admin/certificates"
          className="p-5 rounded-2xl border flex items-center justify-between hover:border-[var(--green)] transition-colors"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <div>
            <span className="text-xs font-mono text-[var(--text-muted)] uppercase">Certificates</span>
            <p className="text-2xl font-extrabold mt-1">{certificates.length}</p>
          </div>
          <FiAward className="text-2xl text-[var(--green)]" />
        </Link>

        <Link
          to="/admin/content"
          className="p-5 rounded-2xl border flex items-center justify-between hover:border-[var(--orange)] transition-colors"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <div>
            <span className="text-xs font-mono text-[var(--text-muted)] uppercase">Downloads</span>
            <p className="text-2xl font-extrabold mt-1">{downloads.length}</p>
          </div>
          <FiFileText className="text-2xl text-[var(--orange)]" />
        </Link>
      </div>

      {/* Trends & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div
          className="lg:col-span-2 rounded-2xl p-6 border space-y-5"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">7-Day Message Activity</h3>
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
          className="rounded-2xl p-6 border space-y-3"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <h3 className="text-lg font-bold mb-2">Quick Actions</h3>
          <Link
            to="/admin/messages"
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-transparent hover:border-[var(--border-neutral)] hover:bg-white/5 transition-colors text-sm font-medium"
          >
            <FiMessageCircle className="text-[var(--green)]" />
            Manage Contact Messages
          </Link>
          <button
            type="button"
            onClick={handleMarkAll}
            className="w-full text-left flex items-center gap-3 px-4 py-3 rounded-xl border border-transparent hover:border-[var(--border-neutral)] hover:bg-white/5 transition-colors text-sm font-medium bg-transparent cursor-pointer text-[var(--text-primary)]"
          >
            <FiCheckSquare className="text-[var(--orange)]" />
            Mark All Messages Read
          </button>
          <button
            type="button"
            onClick={handleExportBackup}
            className="w-full text-left flex items-center gap-3 px-4 py-3 rounded-xl border border-transparent hover:border-[var(--border-neutral)] hover:bg-white/5 transition-colors text-sm font-medium bg-transparent cursor-pointer text-[var(--text-primary)]"
          >
            <FiDownload className="text-[var(--green)]" />
            Export JSON Backup
          </button>
        </div>
      </div>

      {/* Recent Activity */}
      <div
        className="rounded-2xl p-6 border space-y-4"
        style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">Recent Messages</h3>
          <Link to="/admin/messages" className="text-xs font-mono text-[var(--green)] hover:underline">
            View All →
          </Link>
        </div>

        {!stats?.recentMessages?.length ? (
          <p className="text-sm text-[var(--text-muted)] font-mono py-4">
            No contact submissions recorded in this browser yet. Submit the portfolio contact form to test local persistence.
          </p>
        ) : (
          <div className="space-y-2.5">
            {stats.recentMessages.map((msg) => (
              <div
                key={msg.id}
                className="p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${msg.isRead ? "bg-gray-500" : "bg-[var(--green)]"}`} />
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
  );
};

export default AdminDashboard;
