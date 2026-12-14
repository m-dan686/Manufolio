import React, { useEffect, useState } from "react";
import { Outlet, Link, useNavigate, useLocation } from "react-router-dom";
import {
  FiBarChart2,
  FiMessageSquare,
  FiFolder,
  FiImage,
  FiAward,
  FiFileText,
  FiBookOpen,
  FiMonitor,
  FiLink,
  FiArchive,
  FiSettings,
  FiLogOut,
  FiArrowLeft,
  FiMenu,
  FiX
} from "react-icons/fi";
import ThemeToggle from "../components/navbar/ThemeToggle";
import {
  getActiveAdminSession,
  isSupabaseAuthEnabled,
  onAdminAuthStateChange,
  signOutAdmin
} from "../services/cms/authService";

const navItems = [
  { path: "/admin/dashboard", icon: <FiBarChart2 />, label: "Dashboard" },
  { path: "/admin/projects", icon: <FiFolder />, label: "Projects" },
  { path: "/admin/gallery", icon: <FiImage />, label: "Gallery" },
  { path: "/admin/certificates", icon: <FiAward />, label: "Certificates" },
  { path: "/admin/resume", icon: <FiFileText />, label: "Resume" },
  { path: "/admin/education", icon: <FiBookOpen />, label: "Education" },
  { path: "/admin/presentations", icon: <FiMonitor />, label: "Presentations" },
  { path: "/admin/links", icon: <FiLink />, label: "Links" },
  { path: "/admin/messages", icon: <FiMessageSquare />, label: "Messages" },
  { path: "/admin/content", icon: <FiArchive />, label: "Downloads & About" },
  { path: "/admin/settings", icon: <FiSettings />, label: "Settings & Storage" }
];

const AdminLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const supabaseMode = isSupabaseAuthEnabled();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [session, setSession] = useState(null);

  useEffect(() => {
    let active = true;

    const verifySession = () =>
      getActiveAdminSession()
        .then((sess) => {
          if (!active) return;
          setSession(sess);
          setAuthChecking(false);
          if (!sess) {
            navigate("/admin", { replace: true });
          }
        })
        .catch(() => {
          if (active) {
            setSession(null);
            setAuthChecking(false);
            navigate("/admin", { replace: true });
          }
        });

    verifySession();

    const unsubscribe = onAdminAuthStateChange((nextSess) => {
      if (!active) return;
      setSession(nextSess);
      setAuthChecking(false);
      if (!nextSess) {
        navigate("/admin", { replace: true });
      }
    });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        verifySession();
      }
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [navigate]);

  useEffect(() => {
    if (!session?.expiresAt) return undefined;
    const msUntilExpiry = session.expiresAt - Date.now();
    if (msUntilExpiry <= 0) {
      getActiveAdminSession().then((sess) => {
        if (!sess) {
          setSession(null);
          navigate("/admin", { replace: true });
        }
      });
      return undefined;
    }
    const timer = setTimeout(() => {
      getActiveAdminSession().then((sess) => {
        if (!sess) {
          setSession(null);
          navigate("/admin", { replace: true });
        } else {
          setSession(sess);
        }
      });
    }, Math.min(msUntilExpiry + 500, 2147483647));
    return () => clearTimeout(timer);
  }, [session?.expiresAt, navigate]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    await signOutAdmin();
    navigate("/admin", { replace: true });
  };

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)] text-xs font-mono text-[var(--text-muted)]">
        Verifying admin session...
      </div>
    );
  }

  if (!session) return null;

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-6 border-b" style={{ borderColor: "var(--border-neutral)" }}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold tracking-wider">
              MANU<span className="text-[var(--green)]">FOLIO</span>
            </h2>
            <span className="text-[0.65rem] uppercase text-[var(--orange)] tracking-widest font-mono mt-1 block">
              {supabaseMode ? "Cloud Admin CMS" : "Local Demo CMS"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-2 rounded-lg bg-transparent border-none text-[var(--text-primary)] cursor-pointer"
            aria-label="Close admin sidebar"
          >
            <FiX />
          </button>
        </div>
        {session?.operatorName && (
          <p className="text-[0.7rem] font-mono text-[var(--text-muted)] mt-2 truncate">
            {session.operatorName}
          </p>
        )}
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="Admin Navigation">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-colors text-sm font-medium ${
                isActive
                  ? "bg-[var(--green-soft)] text-[var(--green)] border border-[rgba(var(--green-rgb),0.3)] font-bold"
                  : "text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)] border border-transparent"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t space-y-1.5" style={{ borderColor: "var(--border-neutral)" }}>
        <div className="flex items-center justify-between px-3 py-1.5">
          <span className="text-xs font-mono text-[var(--text-muted)]">Theme</span>
          <ThemeToggle />
        </div>
        <Link
          to="/"
          className="flex items-center gap-3 px-4 py-2 w-full rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5 transition-colors font-medium text-sm"
        >
          <FiArrowLeft />
          View Public Portfolio
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-2 w-full rounded-xl text-red-400 hover:bg-red-500/10 transition-colors font-medium text-sm bg-transparent border-none cursor-pointer"
        >
          <FiLogOut />
          {supabaseMode ? "Logout" : "Exit Demo Console"}
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="min-h-screen flex transition-colors duration-300"
      style={{ backgroundColor: "var(--bg-primary)", color: "var(--text-primary)" }}
    >
      <aside
        className="hidden lg:flex w-64 border-r flex-col fixed h-full z-20"
        style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
      >
        <SidebarContent />
      </aside>

      <div
        className="lg:hidden fixed top-0 left-0 right-0 z-30 px-4 py-3 border-b flex items-center justify-between"
        style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
      >
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="p-2 rounded-lg border bg-transparent text-[var(--text-primary)] cursor-pointer"
          style={{ borderColor: "var(--border-neutral)" }}
          aria-label="Open admin menu"
        >
          <FiMenu />
        </button>
        <span className="font-extrabold text-sm tracking-wider">
          MANU<span className="text-[var(--green)]">FOLIO</span> CMS
        </span>
        <ThemeToggle />
      </div>

      {mobileNavOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/70"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-72 h-full border-r"
            style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <SidebarContent />
          </aside>
        </div>
      )}

      <main className="flex-1 lg:ml-64 min-h-screen p-5 sm:p-8 pt-20 lg:pt-8 relative">
        <div className="relative z-10 w-full max-w-6xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;
