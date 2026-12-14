import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { FiShield, FiArrowLeft, FiArrowRight, FiInfo, FiLock, FiMail } from "react-icons/fi";
import ThemeToggle from "../components/navbar/ThemeToggle";
import {
  isSupabaseAuthEnabled,
  signInAdminWithPassword,
  enterLocalPreviewAdmin,
  getActiveAdminSession,
  consumeAdminAuthNotice
} from "../services/cms/authService";

const AdminLogin = () => {
  const supabaseMode = isSupabaseAuthEnabled();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [operatorName, setOperatorName] = useState("Manu (Local Demo)");
  const [error, setError] = useState(() => consumeAdminAuthNotice());
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    getActiveAdminSession().then((session) => {
      if (active && session) {
        navigate("/admin/dashboard", { replace: true });
      }
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleSupabaseLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await signInAdminWithPassword(email, password);
      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnterDemo = (e) => {
    e.preventDefault();
    setError("");
    try {
      enterLocalPreviewAdmin(operatorName);
      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-6 text-[var(--text-primary)] overflow-hidden relative transition-colors duration-300">
      <div className="absolute top-6 left-6 z-50">
        <Link
          to="/"
          className="flex items-center gap-2 text-sm font-mono text-[var(--text-secondary)] hover:text-[var(--green)] transition-colors"
        >
          <FiArrowLeft /> Back to Portfolio
        </Link>
      </div>

      <div className="absolute top-6 right-6 z-50">
        <ThemeToggle />
      </div>

      <div
        className="w-full max-w-md border p-8 rounded-2xl shadow-lg relative z-10 space-y-6"
        style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
      >
        <div className="text-center">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 border"
            style={{
              backgroundColor: "var(--green-soft)",
              color: "var(--green)",
              borderColor: "rgba(var(--green-rgb), 0.35)"
            }}
          >
            <FiShield className="text-2xl" />
          </div>
          <span
            className="inline-block text-[0.65rem] font-mono font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-3"
            style={{ backgroundColor: "var(--orange-soft)", color: "var(--orange)" }}
          >
            {supabaseMode ? "Supabase Administrator Auth" : "Demonstration Access Gate"}
          </span>
          <h1 className="text-3xl font-extrabold">
            Admin <span className="text-[var(--green)]">CMS</span>
          </h1>
          <p className="text-xs font-mono text-[var(--text-muted)] mt-2">
            {supabaseMode
              ? "Authenticated Cloud PostgreSQL & Storage CMS"
              : "Local Browser CMS • Configure Supabase for Shared Persistence"}
          </p>
        </div>

        {error && (
          <div role="alert" className="p-3.5 rounded-xl text-xs font-mono text-red-400 bg-red-500/10 border border-red-500/30">
            {error}
          </div>
        )}

        {supabaseMode ? (
          <form onSubmit={handleSupabaseLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1.5">
                Admin Email
              </label>
              <div className="relative">
                <FiMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl pl-10 pr-4 py-3 text-sm font-mono"
                  placeholder="admin@yourdomain.com"
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1.5">
                Password
              </label>
              <div className="relative">
                <FiLock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl pl-10 pr-4 py-3 text-sm font-mono"
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[var(--green)] hover:opacity-90 text-white font-mono font-bold text-sm py-3.5 rounded-xl transition-opacity flex items-center justify-center gap-2 border-none cursor-pointer disabled:opacity-50"
            >
              {submitting ? "Verifying Credentials..." : "Sign In to Admin CMS"} <FiArrowRight />
            </button>
          </form>
        ) : (
          <>
            <div
              className="p-4 rounded-xl border text-xs leading-relaxed flex gap-3"
              style={{
                backgroundColor: "var(--bg-secondary)",
                borderColor: "rgba(var(--orange-rgb), 0.3)",
                color: "var(--text-secondary)"
              }}
            >
              <FiInfo className="text-[var(--orange)] text-lg flex-shrink-0 mt-0.5" />
              <div>
                <strong className="text-[var(--orange)] block mb-0.5 font-mono uppercase text-[0.7rem]">
                  Supabase Not Configured
                </strong>
                Set <code className="font-mono">VITE_SUPABASE_URL</code> and{" "}
                <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code> to enforce authenticated
                PostgreSQL + Storage security. Below is local IndexedDB preview mode.
              </div>
            </div>

            <form onSubmit={handleEnterDemo} className="space-y-4">
              <div>
                <label htmlFor="demo-operator-name" className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-2 tracking-wider">
                  Session Label
                </label>
                <input
                  id="demo-operator-name"
                  type="text"
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  className="w-full rounded-xl px-4 py-3 text-sm font-mono"
                  placeholder="Reviewer / Local Admin"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full bg-[var(--green)] hover:bg-[var(--orange)] text-white font-mono font-bold text-sm py-3.5 rounded-xl transition-colors flex items-center justify-center gap-2 border-none cursor-pointer"
              >
                Enter Demo Admin Console <FiArrowRight />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default AdminLogin;
