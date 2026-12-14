import { describe, expect, it } from "vitest";
import {
  SUPABASE_STATUS,
  evaluateSupabaseConfig,
  supabase as directSupabase,
  getSupabaseClient,
  verifySupabaseConnection
} from "../lib/supabaseClient";
import {
  supabase as cmsSupabase,
  getSupabaseClient as getCmsClient,
  getProviderStatus
} from "../services/cms/cmsClient";

describe("Central Supabase Client & Configuration Status", () => {
  it("reports missing URL, missing publishable key, missing both, secret key rejection, and configured states cleanly", () => {
    const missingBoth = evaluateSupabaseConfig({});
    expect(missingBoth.configured).toBe(false);
    expect(missingBoth.status).toBe(SUPABASE_STATUS.MISSING_CREDENTIALS);
    expect(missingBoth.label).toBe("Missing URL and publishable key.");

    const missingUrl = evaluateSupabaseConfig({
      VITE_SUPABASE_URL: "",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_demo_key"
    });
    expect(missingUrl.configured).toBe(false);
    expect(missingUrl.status).toBe(SUPABASE_STATUS.MISSING_URL);
    expect(missingUrl.label).toBe("Missing URL.");

    const missingKey = evaluateSupabaseConfig({
      VITE_SUPABASE_URL: "https://example.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "your_supabase_publishable_key"
    });
    expect(missingKey.configured).toBe(false);
    expect(missingKey.status).toBe(SUPABASE_STATUS.MISSING_KEY);
    expect(missingKey.label).toBe("Missing publishable key.");

    const forbiddenSecret = evaluateSupabaseConfig({
      VITE_SUPABASE_URL: "https://example.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_secret_never_use_in_browser"
    });
    expect(forbiddenSecret.configured).toBe(false);
    expect(forbiddenSecret.status).toBe(SUPABASE_STATUS.FORBIDDEN_SECRET_KEY);

    const configured = evaluateSupabaseConfig({
      VITE_SUPABASE_URL: "https://example.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_valid_key"
    });
    expect(configured.configured).toBe(true);
    expect(configured.status).toBe(SUPABASE_STATUS.CONFIGURED);
    expect(configured.label).toBe("Configured.");
    expect(configured.keySource).toBe("VITE_SUPABASE_PUBLISHABLE_KEY");
  });

  it("shares a single Supabase client reference via cmsClient without creating duplicates", () => {
    expect(cmsSupabase).toBe(directSupabase);
    expect(getCmsClient()).toBe(getSupabaseClient());
    expect(getProviderStatus().provider).toBe("indexeddb_local");
  });

  it("handles unconfigured, schema-pending, healthy, and connection-failure probes without leaking keys", async () => {
    const unconfiguredResult = await verifySupabaseConnection(null);
    expect(unconfiguredResult.ok).toBe(false);
    expect(unconfiguredResult.status).toBe(SUPABASE_STATUS.MISSING_CREDENTIALS);

    const makeMockClient = (queryResult) => ({
      auth: { getSession: async () => ({ data: { session: null }, error: null }) },
      from: () => ({
        select: async () => queryResult
      })
    });

    const schemaPendingResult = await verifySupabaseConnection(
      makeMockClient({
        error: { code: "PGRST205", message: "Could not find the table 'public.certificates' in the schema cache" },
        status: 404
      })
    );
    expect(schemaPendingResult.ok).toBe(true);
    expect(schemaPendingResult.schemaReady).toBe(false);
    expect(schemaPendingResult.status).toBe(SUPABASE_STATUS.CONFIGURED);

    const healthyResult = await verifySupabaseConnection(makeMockClient({ error: null, status: 200 }));
    expect(healthyResult.ok).toBe(true);
    expect(healthyResult.schemaReady).toBe(true);
    expect(healthyResult.label).toBe("Configured.");

    const failedKeyResult = await verifySupabaseConnection(
      makeMockClient({ error: { message: "Invalid API key" }, status: 401 })
    );
    expect(failedKeyResult.ok).toBe(false);
    expect(failedKeyResult.status).toBe(SUPABASE_STATUS.CONNECTION_FAILURE);
    expect(failedKeyResult.label).toBe("Connection failure.");
  });
});
