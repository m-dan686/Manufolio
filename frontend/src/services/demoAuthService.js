const DEMO_SESSION_KEY = "manufolio_demo_admin_session";

/**
 * Demonstration-only Admin Access Gate.
 * Uses sessionStorage for temporary UI navigation state.
 * Note: Client-side checks cannot provide real security or protect private secrets.
 */
export function enterDemoSession({ operatorName = "Demo Reviewer" } = {}) {
  const session = {
    mode: "DEMO_ADMIN",
    operatorName: String(operatorName || "Demo Reviewer").trim() || "Demo Reviewer",
    enteredAt: new Date().toISOString()
  };
  try {
    sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
  } catch (err) {
    console.warn("[DEMO AUTH] Unable to persist sessionStorage state:", err);
  }
  return session;
}

export function exitDemoSession() {
  try {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
  } catch (err) {
    console.warn("[DEMO AUTH] Unable to clear sessionStorage state:", err);
  }
}

export function getDemoSession() {
  try {
    const raw = sessionStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.mode === "DEMO_ADMIN" ? parsed : null;
  } catch {
    return null;
  }
}

export function isDemoAuthenticated() {
  return Boolean(getDemoSession());
}
