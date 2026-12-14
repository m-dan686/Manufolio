import { getSupabaseClient, isSupabaseConfigured } from "./cmsClient";
import { enterDemoSession, exitDemoSession, getDemoSession, isDemoAuthenticated } from "../demoAuthService";

const AUTH_NOTICE_KEY = "manufolio_admin_auth_notice";

export function isSupabaseAuthEnabled() {
  return isSupabaseConfigured();
}

export function setAdminAuthNotice(notice) {
  try {
    if (notice) sessionStorage.setItem(AUTH_NOTICE_KEY, String(notice));
    else sessionStorage.removeItem(AUTH_NOTICE_KEY);
  } catch {
    // Ignore sessionStorage restriction errors
  }
}

export function consumeAdminAuthNotice() {
  try {
    const val = sessionStorage.getItem(AUTH_NOTICE_KEY) || "";
    sessionStorage.removeItem(AUTH_NOTICE_KEY);
    return val;
  } catch {
    return "";
  }
}

export function isSessionExpired(session) {
  if (!session?.expires_at) return false;
  return Number(session.expires_at) * 1000 <= Date.now();
}

async function fetchAdminRegistryEntry(supabase, userId) {
  if (!supabase || !userId) return null;
  const { data, error } = await supabase
    .from("admin_users")
    .select("user_id, email")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) return null;
  return data;
}

function formatSupabaseAdminSession(session, adminRow) {
  const user = session?.user;
  return {
    mode: "SUPABASE_ADMIN",
    userId: user.id,
    email: adminRow?.email || user.email,
    operatorName: adminRow?.email || user.email,
    expiresAt: session?.expires_at ? Number(session.expires_at) * 1000 : null
  };
}

function isTokenInvalidError(error) {
  if (!error) return false;
  const status = Number(error.status || 0);
  const msg = String(error.message || "").toLowerCase();
  return (
    status === 401 ||
    status === 403 ||
    msg.includes("jwt") ||
    msg.includes("expired") ||
    msg.includes("invalid token") ||
    msg.includes("user from sub claim in jwt does not exist")
  );
}

/**
 * Authenticates an administrator using Supabase Auth (Email + Password) when configured,
 * verifying membership in public.admin_users. Public sign-up is intentionally disallowed.
 */
export async function signInAdminWithPassword(email, password) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error(
      "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to use production admin authentication."
    );
  }

  const cleanEmail = String(email || "").trim();
  if (!cleanEmail || !password) {
    throw new Error("Email and password are required.");
  }

  setAdminAuthNotice("");

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password
  });

  if (error || !data?.user || !data?.session) {
    throw new Error(error?.message || "Invalid administrator credentials.");
  }

  // Verify user is registered in public.admin_users (RLS denies non-admin rows)
  const adminRow = await fetchAdminRegistryEntry(supabase, data.user.id);
  if (!adminRow) {
    await supabase.auth.signOut();
    throw new Error(
      "Access denied: this account is not registered as a portfolio administrator."
    );
  }

  return formatSupabaseAdminSession(data.session, adminRow);
}

/**
 * Local IndexedDB preview login (ONLY available when Supabase is unconfigured).
 */
export function enterLocalPreviewAdmin(operatorName) {
  if (isSupabaseConfigured()) {
    throw new Error("Local demo access is disabled when Supabase Auth is active.");
  }
  return enterDemoSession({ operatorName });
}

/**
 * Restores and validates the active administrator session, handling expiry and non-admin revocation.
 */
export async function getActiveAdminSession() {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.getSession();
    if (error || !data?.session?.user) return null;

    let activeSession = data.session;

    if (isSessionExpired(activeSession)) {
      const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession();
      if (refreshErr || !refreshed?.session?.user || isSessionExpired(refreshed.session)) {
        setAdminAuthNotice("Your administrator session expired. Please sign in again.");
        await supabase.auth.signOut();
        return null;
      }
      activeSession = refreshed.session;
    }

    // Confirm token validity against Supabase Auth server (handles revocation / deleted accounts)
    if (typeof supabase.auth.getUser === "function") {
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (isTokenInvalidError(userErr) || (userData && !userData.user)) {
        setAdminAuthNotice("Your administrator session is no longer valid. Please sign in again.");
        await supabase.auth.signOut();
        return null;
      }
    }

    const adminRow = await fetchAdminRegistryEntry(supabase, activeSession.user.id);
    if (!adminRow) {
      setAdminAuthNotice("Access denied: account is not authorized as an administrator.");
      await supabase.auth.signOut();
      return null;
    }

    return formatSupabaseAdminSession(activeSession, adminRow);
  }

  return isDemoAuthenticated() ? getDemoSession() : null;
}

/**
 * Enforces administrator authorization before CMS writes or migrations.
 */
export async function requireAdminAuthorization() {
  const session = await getActiveAdminSession();
  if (!session) {
    throw new Error("Administrator authentication required to perform this action.");
  }
  return session;
}

export async function signOutAdmin() {
  exitDemoSession();
  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
}

export function onAdminAuthStateChange(callback) {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === "SIGNED_OUT" || !session?.user) {
      callback(null);
      return;
    }

    if (isSessionExpired(session)) {
      setAdminAuthNotice("Your administrator session expired. Please sign in again.");
      await supabase.auth.signOut();
      callback(null);
      return;
    }

    const adminRow = await fetchAdminRegistryEntry(supabase, session.user.id);
    if (!adminRow) {
      setAdminAuthNotice("Access denied: account is not authorized as an administrator.");
      await supabase.auth.signOut();
      callback(null);
    } else {
      callback(formatSupabaseAdminSession(session, adminRow));
    }
  });
  return () => data.subscription.unsubscribe();
}
