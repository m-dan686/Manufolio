import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import * as cmsClient from "../services/cms/cmsClient";
import {
  signInAdminWithPassword,
  getActiveAdminSession,
  requireAdminAuthorization,
  signOutAdmin,
  consumeAdminAuthNotice
} from "../services/cms/authService";
import { uploadCmsFile } from "../services/cms/storageService";
import {
  inspectIndexedDbMigration,
  runIndexedDbToSupabaseMigration
} from "../services/cms/migrationService";
import AdminLayout from "../admin/AdminLayout";
import AdminLogin from "../admin/AdminLogin";
import { resetDatabaseConnection, getAllRecords } from "../database/db";
import { resetSeedCache } from "../database/seed";
import { STORE_NAMES } from "../database/schema";

function createInMemorySupabaseMock({
  adminUserIds = new Set(["admin-uuid-1"]),
  failUploadOnce = false
} = {}) {
  let currentSession = null;
  let uploadFailTriggered = false;

  const tables = {
    projects: [],
    certificates: [],
    resume_versions: [],
    education: [],
    presentations: [],
    external_links: [],
    portfolio_settings: [],
    contact_messages: []
  };

  const buckets = {
    "portfolio-certificates": new Map(),
    "portfolio-resumes": new Map(),
    "portfolio-projects": new Map(),
    "portfolio-presentations": new Map()
  };

  let idCounter = 1;
  const nextUuid = () => `00000000-0000-4000-8000-${String(idCounter++).padStart(12, "0")}`;

  const client = {
    __tables: tables,
    __buckets: buckets,
    __setSession(sess) {
      currentSession = sess;
    },
    auth: {
      signInWithPassword: vi.fn(async ({ email, password }) => {
        if (password !== "CorrectHorseBattery!") {
          return { data: { user: null, session: null }, error: { message: "Invalid login credentials" } };
        }
        const userId = email === "admin@manufolio.dev" ? "admin-uuid-1" : "regular-user-2";
        const session = {
          user: { id: userId, email },
          expires_at: Math.floor(Date.now() / 1000) + 3600
        };
        currentSession = session;
        return { data: { user: session.user, session }, error: null };
      }),
      getSession: vi.fn(async () => ({ data: { session: currentSession }, error: null })),
      refreshSession: vi.fn(async () => ({ data: { session: null }, error: { message: "Refresh expired" } })),
      getUser: vi.fn(async () => ({
        data: { user: currentSession?.user || null },
        error: currentSession ? null : { status: 401, message: "JWT expired" }
      })),
      signOut: vi.fn(async () => {
        currentSession = null;
        return { error: null };
      }),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } }
      }))
    },
    from(tableName) {
      if (tableName === "admin_users") {
        return {
          select() {
            return {
              eq(_col, val) {
                return {
                  maybeSingle: async () => {
                    const isAdmin = currentSession?.user && adminUserIds.has(val);
                    return isAdmin
                      ? { data: { user_id: val, email: currentSession.user.email }, error: null }
                      : { data: null, error: null };
                  }
                };
              }
            };
          }
        };
      }

      return {
        select: async () => ({ data: tables[tableName] || [], error: null }),
        insert(payload) {
          const rows = Array.isArray(payload) ? payload : [payload];
          const inserted = rows.map((r) => ({ id: nextUuid(), ...r }));
          tables[tableName].push(...inserted);
          return {
            then(resolve) {
              resolve({ data: inserted, error: null });
            },
            select() {
              return {
                single: async () => ({ data: inserted[0], error: null })
              };
            }
          };
        }
      };
    },
    storage: {
      from(bucket) {
        return {
          upload: vi.fn(async (path, blob) => {
            if (!currentSession?.user || !adminUserIds.has(currentSession.user.id)) {
              return { error: { statusCode: 403, message: "new row violates row-level security policy" } };
            }
            if (failUploadOnce && !uploadFailTriggered) {
              uploadFailTriggered = true;
              return { error: { statusCode: 500, message: "Transient storage error" } };
            }
            if (buckets[bucket].has(path)) {
              return { error: { statusCode: 409, message: "The resource already exists" } };
            }
            buckets[bucket].set(path, { name: path.split("/").pop(), size: blob.size || 128 });
            return { data: { path }, error: null };
          }),
          list: vi.fn(async (folder = "", opts = {}) => {
            const items = [];
            for (const [k, meta] of buckets[bucket].entries()) {
              const inFolder = !folder || k.startsWith(`${folder}/`);
              if (inFolder && (!opts.search || meta.name.includes(opts.search))) {
                items.push({ name: meta.name, id: k });
              }
            }
            return { data: items, error: null };
          }),
          getPublicUrl(path) {
            return { data: { publicUrl: `https://example.supabase.co/storage/v1/object/public/${bucket}/${path}` } };
          }
        };
      }
    }
  };

  return client;
}

describe("Phase 2 — Admin Auth Hardening & Idempotent Migration", () => {
  let mockClient;

  beforeEach(async () => {
    vi.restoreAllMocks();
    resetSeedCache();
    await resetDatabaseConnection();
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase("manufolioDB");
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
    sessionStorage.clear();
    mockClient = createInMemorySupabaseMock();
    vi.spyOn(cmsClient, "isSupabaseConfigured").mockReturnValue(true);
    vi.spyOn(cmsClient, "getSupabaseClient").mockReturnValue(mockClient);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("authenticates registered admins, rejects invalid credentials and ordinary users, handles session expiry, and protects routes", async () => {
    await expect(signInAdminWithPassword("admin@manufolio.dev", "WrongPass")).rejects.toThrow(
      /Invalid login credentials/i
    );

    // Ordinary authenticated user NOT in public.admin_users is denied & signed out
    await expect(signInAdminWithPassword("visitor@example.com", "CorrectHorseBattery!")).rejects.toThrow(
      /not registered as a portfolio administrator/i
    );
    expect(mockClient.auth.signOut).toHaveBeenCalled();
    expect(await getActiveAdminSession()).toBeNull();
    await expect(requireAdminAuthorization()).rejects.toThrow(/Administrator authentication required/i);

    // Storage upload fails closed when unauthorized
    const dummyPdf = new File(["%PDF-1.4"], "unauth.pdf", { type: "application/pdf" });
    await expect(uploadCmsFile("portfolio-resumes", dummyPdf)).rejects.toThrow(
      /Administrator authentication required/i
    );

    // Protected route redirects unauthenticated requests to /admin
    render(
      <MemoryRouter initialEntries={["/admin/dashboard"]}>
        <Routes>
          <Route path="/admin" element={<AdminLogin />} />
          <Route path="/admin/*" element={<AdminLayout />}>
            <Route path="dashboard" element={<div>Secret Admin Console</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText(/Supabase Administrator Auth/i)).toBeInTheDocument();
    });
    expect(screen.queryByText("Secret Admin Console")).not.toBeInTheDocument();

    // Valid registered admin login & session restoration across refresh
    const adminSession = await signInAdminWithPassword("admin@manufolio.dev", "CorrectHorseBattery!");
    expect(adminSession.mode).toBe("SUPABASE_ADMIN");
    expect((await getActiveAdminSession())?.email).toBe("admin@manufolio.dev");

    // Expired token triggers failed refresh -> signOut + expiry notice
    mockClient.__setSession({
      user: { id: "admin-uuid-1", email: "admin@manufolio.dev" },
      expires_at: Math.floor(Date.now() / 1000) - 60
    });
    expect(await getActiveAdminSession()).toBeNull();
    expect(consumeAdminAuthNotice()).toMatch(/expired/i);

    // Explicit logout clears session
    await signInAdminWithPassword("admin@manufolio.dev", "CorrectHorseBattery!");
    await signOutAdmin();
    expect(await getActiveAdminSession()).toBeNull();
  });

  it("inspects all 10 IndexedDB stores, uploads & verifies binary assets safely, prevents duplicates on re-run, and preserves local IndexedDB", async () => {
    await signInAdminWithPassword("admin@manufolio.dev", "CorrectHorseBattery!");

    // Mock local static asset fetch responses cleanly for PDFs & WebPs
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        const lower = String(url).toLowerCase();
        const type = lower.endsWith(".pdf") ? "application/pdf" : "image/webp";
        const content = lower.endsWith(".pdf") ? "%PDF-1.4 mock binary" : "RIFFWEBP";
        return {
          ok: true,
          status: 200,
          headers: { get: () => type },
          blob: async () => new Blob([content], { type })
        };
      })
    );

    mockClient = createInMemorySupabaseMock({ failUploadOnce: true });
    vi.spyOn(cmsClient, "getSupabaseClient").mockReturnValue(mockClient);
    await signInAdminWithPassword("admin@manufolio.dev", "CorrectHorseBattery!");

    // Dry-run preview
    const preview = await inspectIndexedDbMigration();
    expect(preview.beforeCounts.local.projects).toBe(7);
    expect(preview.beforeCounts.local.certificates).toBe(13);
    expect(preview.beforeCounts.local.resume_versions).toBe(1);
    expect(preview.beforeCounts.local.education).toBe(2);
    expect(preview.beforeCounts.local.external_links).toBe(11);
    expect(preview.preview.projects.toMigrate).toBe(7);
    expect(preview.preview.certificates.toMigrate).toBe(13);

    // Run migration (includes 1 simulated transient upload error that auto-retries!)
    const progressEvents = [];
    const firstReport = await runIndexedDbToSupabaseMigration({
      batchSize: 4,
      onProgress: (e) => progressEvents.push(e)
    });

    expect(progressEvents.length).toBeGreaterThan(0);
    expect(firstReport.migrated.projects).toHaveLength(7);
    expect(firstReport.migrated.certificates).toHaveLength(13);
    expect(firstReport.migrated.resume_versions).toHaveLength(1);
    expect(firstReport.migrated.education).toHaveLength(2);
    expect(firstReport.migrated.external_links).toHaveLength(11);
    expect(firstReport.migrated.portfolio_settings).toHaveLength(2);
    expect(firstReport.skippedLocalPrivate).toHaveLength(7);
    expect(firstReport.failedRecords).toHaveLength(0);
    expect(firstReport.failedFiles).toHaveLength(0);
    // 3 project images + 13 cert PDFs + 13 cert WebPs + 1 resume PDF = 30 verified storage files
    expect(firstReport.uploadedFiles).toHaveLength(30);
    expect(firstReport.afterCounts.cloud.projects).toBe(7);
    expect(firstReport.afterCounts.cloud.certificates).toBe(13);

    // Verify local IndexedDB data was NEVER deleted
    expect((await getAllRecords(STORE_NAMES.PROJECTS)).length).toBe(7);
    expect((await getAllRecords(STORE_NAMES.CERTIFICATES)).length).toBe(13);

    // Re-run migration: idempotent duplicate prevention creates 0 new cloud records
    const secondReport = await runIndexedDbToSupabaseMigration({ batchSize: 4 });
    expect(secondReport.migrated.projects).toHaveLength(0);
    expect(secondReport.migrated.certificates).toHaveLength(0);
    expect(secondReport.skippedDuplicates.projects).toHaveLength(7);
    expect(secondReport.skippedDuplicates.certificates).toHaveLength(13);
    expect(secondReport.skippedDuplicates.resume_versions).toHaveLength(1);
    expect(secondReport.skippedDuplicates.education).toHaveLength(2);
    expect(secondReport.skippedDuplicates.external_links).toHaveLength(11);
    expect(secondReport.afterCounts.cloud.projects).toBe(7);
    expect(secondReport.afterCounts.cloud.certificates).toBe(13);
  });
});
