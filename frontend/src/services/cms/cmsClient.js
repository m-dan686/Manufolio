import {
  supabase,
  getSupabaseClient,
  isSupabaseConfigured,
  getSupabaseConfigStatus,
  verifySupabaseConnection,
  SUPABASE_STATUS
} from "../../lib/supabaseClient";

export {
  supabase,
  getSupabaseClient,
  isSupabaseConfigured,
  getSupabaseConfigStatus,
  verifySupabaseConnection,
  SUPABASE_STATUS
};

export function getProviderStatus() {
  const supabaseConfig = getSupabaseConfigStatus();
  const supabaseReady = isSupabaseConfigured();

  return {
    provider: supabaseReady ? "supabase" : "indexeddb_local",
    supabaseConfigured: supabaseReady,
    supabaseStatus: supabaseConfig.status,
    supabaseLabel: supabaseConfig.label,
    supabaseMessage: supabaseConfig.message
  };
}
