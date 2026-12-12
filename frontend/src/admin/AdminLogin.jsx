import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { FiShield, FiArrowLeft, FiArrowRight, FiInfo } from "react-icons/fi";
import ThemeToggle from "../components/navbar/ThemeToggle";
import { enterDemoSession, isDemoAuthenticated } from "../services/demoAuthService";

const AdminLogin = () => {
  const [operatorName, setOperatorName] = useState("Manu (Local Demo)");
  const navigate = useNavigate();

  useEffect(() => {
    if (isDemoAuthenticated()) {
      navigate("/admin/dashboard", { replace: true });
    }
  }, [navigate]);

  const handleEnterDemo = (e) => {
    e.preventDefault();
    enterDemoSession({ operatorName });
    navigate("/admin/dashboard");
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

      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] bg-green/10 rounded-full blur-[110px] pointer-events-none" />

      <div className="w-full max-w-md bg-[var(--card-bg)] backdrop-blur-xl border-2 border-[var(--card-border)] p-8 rounded-3xl shadow-2xl relative z-10 space-y-6">
        <div className="text-center">
          <div className="w-16 h-16 bg-green/10 text-[var(--green)] rounded-2xl flex items-center justify-center mx-auto mb-4 border border-green/30">
            <FiShield className="text-2xl" />
          </div>
          <span className="inline-block text-[0.65rem] font-mono font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-[var(--orange-soft)] text-[var(--orange)] mb-3">
            Demonstration Access Gate
          </span>
          <h1 className="text-3xl font-extrabold">
            Admin <span className="text-[var(--green)]">Console</span>
          </h1>
          <p className="text-xs font-mono text-[var(--text-muted)] mt-2">
            Local Browser CMS • IndexedDB Persistence
          </p>
        </div>

        <div className="p-4 rounded-2xl border text-xs leading-relaxed flex gap-3"
             style={{ backgroundColor: "var(--bg-secondary)", borderColor: "rgba(var(--orange-rgb), 0.3)", color: "var(--text-secondary)" }}>
          <FiInfo className="text-[var(--orange)] text-lg flex-shrink-0 mt-0.5" />
          <div>
            <strong className="text-[var(--orange)] block mb-0.5 font-mono uppercase text-[0.7rem]">
              Frontend-Only Notice
            </strong>
            This is a local demonstration access gate using <code className="font-mono">sessionStorage</code> and{" "}
            <code className="font-mono">IndexedDB</code>. It does not enforce server-side authentication or protect private secrets.
          </div>
        </div>

        <form onSubmit={handleEnterDemo} className="space-y-5">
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
            className="w-full bg-[var(--green)] hover:bg-[var(--orange)] text-white font-mono font-bold text-sm py-3.5 rounded-xl transition-colors flex items-center justify-center gap-2 border-none cursor-pointer shadow-lg"
          >
            Enter Demo Admin Console <FiArrowRight />
          </button>
        </form>
      </div>
    </div>
  );
};

export default AdminLogin;
