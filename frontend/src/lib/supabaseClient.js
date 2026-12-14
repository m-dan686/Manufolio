import { createClient } from "@supabase/supabase-js";

export const SUPABASE_STATUS = {
  CONFIGURED: "configured",
  MISSING_URL: "missing_url",
  MISSING_KEY: "missing_publishable_key",
  MISSING_CREDENTIALS: "missing_credentials",
  INVALID_URL: "invalid_url",
  FORBIDDEN_SECRET_KEY: "forbidden_secret_key",
  CONNECTION_FAILURE: "connection_failure"
};

function isPlaceholderValue(value) {
  const normalized = String(value || "").trim();
  return (
    !normalized ||
    normalized.includes("your-project-id") ||
    normalized.includes("your_supabase_publishable_key") ||
    normalized.includes("your_supabase_anon_key") ||
    normalized.startsWith("your_")
  );
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(String(value || "").trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isForbiddenSecretKey(value) {
  const normalized = String(value || "").trim().toLowerCase();
  return normalized.startsWith("sb_secret_") || normalized.includes("service_role");
}

function readSupabaseEnv(env = import.meta.env) {
  const source = env || {};
  const url = String(source.VITE_SUPABASE_URL || "").trim();
  const publishableKey = String(source.VITE_SUPABASE_PUBLISHABLE_KEY || "").trim();
  const legacyAnonKey = String(source.VITE_SUPABASE_ANON_KEY || "").trim();

  if (!isPlaceholderValue(publishableKey)) {
    return { url, key: publishableKey, keySource: "VITE_SUPABASE_PUBLISHABLE_KEY" };
  }
  if (!isPlaceholderValue(legacyAnonKey)) {
    return { url, key: legacyAnonKey, keySource: "VITE_SUPABASE_ANON_KEY" };
  }
  return { url, key: "", keySource: null };
}

/**
 * Validates Supabase browser environment variables without exposing raw credentials.
 */
export function evaluateSupabaseConfig(env = import.meta.env) {
  const { url, key, keySource } = readSupabaseEnv(env);
  const hasUrl = !isPlaceholderValue(url);
  const hasKey = !isPlaceholderValue(key);

  if (!hasUrl && !hasKey) {
    return {
      configured: false,
      status: SUPABASE_STATUS.MISSING_CREDENTIALS,
      label: "Missing URL and publishable key.",
      message: "Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.",
      hasUrl: false,
      hasPublishableKey: false,
      keySource: null
    };
  }

  if (!hasUrl) {
    return {
      configured: false,
      status: SUPABASE_STATUS.MISSING_URL,
      label: "Missing URL.",
      message: "VITE_SUPABASE_URL is missing or uses a placeholder value.",
      hasUrl: false,
      hasPublishableKey: true,
      keySource
    };
  }

  if (!isValidHttpUrl(url)) {
    return {
      configured: false,
      status: SUPABASE_STATUS.INVALID_URL,
      label: "Missing URL.",
      message: "VITE_SUPABASE_URL must be a valid HTTP/HTTPS Supabase project URL.",
      hasUrl: false,
      hasPublishableKey: hasKey,
      keySource
    };
  }

  if (!hasKey) {
    return {
      configured: false,
      status: SUPABASE_STATUS.MISSING_KEY,
      label: "Missing publishable key.",
      message: "VITE_SUPABASE_PUBLISHABLE_KEY is missing or uses a placeholder value.",
      hasUrl: true,
      hasPublishableKey: false,
      keySource: null
    };
  }

  if (isForbiddenSecretKey(key)) {
    return {
      configured: false,
      status: SUPABASE_STATUS.FORBIDDEN_SECRET_KEY,
      label: "Missing publishable key.",
      message: "Refusing to initialize browser client with a secret or service-role key. Use VITE_SUPABASE_PUBLISHABLE_KEY.",
      hasUrl: true,
      hasPublishableKey: false,
      keySource: null
    };
  }

  return {
    configured: true,
    status: SUPABASE_STATUS.CONFIGURED,
    label: "Configured.",
    message: "Supabase URL and publishable key validated.",
    hasUrl: true,
    hasPublishableKey: true,
    keySource
  };
}

const initialEnv = readSupabaseEnv(import.meta.env);
const initialConfig = evaluateSupabaseConfig(import.meta.env);

/**
 * Single reusable Supabase browser client instance (null when unconfigured).
 */
export const supabase = initialConfig.configured
  ? createClient(initialEnv.url, initialEnv.key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
      }
    })
  : null;

export function getSupabaseConfigStatus() {
  return evaluateSupabaseConfig(import.meta.env);
}

export function isSupabaseConfigured() {
  return Boolean(supabase) && getSupabaseConfigStatus().configured;
}

export function getSupabaseClient() {
  return isSupabaseConfigured() ? supabase : null;
}

function isMissingSchemaError(error) {
  const code = String(error?.code || "").toUpperCase();
  const message = String(error?.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    message.includes("does not exist") ||
    message.includes("schema cache")
  );
}

function isAuthOrKeyError(error, status) {
  const msg = String(error?.message || "").toLowerCase();
  return (
    status === 401 ||
    status === 403 ||
    msg.includes("invalid api key") ||
    msg.includes("no api key found") ||
    msg.includes("jwt")
  );
}

/**
 * Verifies live Supabase network connectivity and API key acceptance without exposing credentials.
 */
export async function verifySupabaseConnection(clientOverride) {
  const checkedAt = new Date().toISOString();
  const usingOverride = clientOverride !== undefined;
  const client = usingOverride ? clientOverride : getSupabaseClient();

  if (!usingOverride) {
    const config = getSupabaseConfigStatus();
    if (!config.configured || !client) {
      return {
        ok: false,
        status: config.status,
        label: config.label,
        schemaReady: false,
        checkedAt,
        message: config.message
      };
    }
  } else if (!client) {
    return {
      ok: false,
      status: SUPABASE_STATUS.MISSING_CREDENTIALS,
      label: "Missing URL and publishable key.",
      schemaReady: false,
      checkedAt,
      message: "Supabase client is not initialized."
    };
  }

  try {
    await client.auth.getSession();

    const { error, status } = await client
      .from("certificates")
      .select("id", { count: "exact", head: true });

    if (!error) {
      return {
        ok: true,
        status: SUPABASE_STATUS.CONFIGURED,
        label: "Configured.",
        schemaReady: true,
        checkedAt,
        message: "Connected to Supabase project and CMS database schema is ready."
      };
    }

    if (isMissingSchemaError(error)) {
      return {
        ok: true,
        status: SUPABASE_STATUS.CONFIGURED,
        label: "Configured.",
        schemaReady: false,
        checkedAt,
        message:
          "Connected to Supabase API with valid publishable key; CMS tables are not created yet (run supabase/migrations/001_manufolio_cms.sql). Falling back to IndexedDB until migrated."
      };
    }

    if (isAuthOrKeyError(error, status)) {
      return {
        ok: false,
        status: SUPABASE_STATUS.CONNECTION_FAILURE,
        label: "Connection failure.",
        schemaReady: false,
        checkedAt,
        message: "Supabase rejected the publishable API key."
      };
    }

    return {
      ok: false,
      status: SUPABASE_STATUS.CONNECTION_FAILURE,
      label: "Connection failure.",
      schemaReady: false,
      checkedAt,
      message: "Unable to verify Supabase connection cleanly. Local IndexedDB fallback remains active."
    };
  } catch (err) {
    const detail = err?.name === "TypeError" ? "Network request to Supabase failed." : "Supabase connection check failed.";
    return {
      ok: false,
      status: SUPABASE_STATUS.CONNECTION_FAILURE,
      label: "Connection failure.",
      schemaReady: false,
      checkedAt,
      message: `${detail} Local IndexedDB fallback remains active.`
    };
  }
}
