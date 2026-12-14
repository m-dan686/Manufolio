import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import * as cmsClient from "../services/cms/cmsClient";
import * as authService from "../services/cms/authService";
import {
  fetchCertificates,
  upsertCertificate,
  removeCertificateRecord
} from "../services/cms/certificateService";
import { resetDatabaseConnection } from "../database/db";
import { resetSeedCache } from "../database/seed";

function createCertSupabaseMock({ failSelect = false, initialCloudRows = [] } = {}) {
  const rows = [...initialCloudRows];
  const removedPaths = [];
  let uuidCounter = 100;

  return {
    __rows: rows,
    __removedPaths: removedPaths,
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: "admin-1", email: "admin@manufolio.dev" } } },
        error: null
      })
    },
    from(tableName) {
      if (tableName !== "certificates") {
        return { select: async () => ({ data: [], error: null }) };
      }

      return {
        select(_cols, options) {
          let filtered = [...rows];
          const builder = {
            order() {
              return builder;
            },
            eq(col, val) {
              filtered = filtered.filter((r) => r[col] === val);
              return builder;
            },
            neq(col, val) {
              filtered = filtered.filter((r) => r[col] !== val);
              return builder;
            },
            maybeSingle: async () => ({ data: filtered[0] || null, error: null }),
            range: async (from, to) => {
              if (failSelect) return { data: null, error: { message: "Simulated cloud outage" } };
              return { data: filtered.slice(from, to + 1), error: null };
            },
            then(resolve) {
              if (failSelect) {
                resolve({ data: null, count: 0, error: { message: "Simulated cloud outage" } });
              } else if (options?.head) {
                resolve({ data: null, count: filtered.length, error: null });
              } else {
                resolve({ data: filtered, error: null });
              }
            }
          };
          return builder;
        },
        insert(payload) {
          const item = Array.isArray(payload) ? payload[0] : payload;
          const created = {
            id: `00000000-0000-4000-8000-${String(uuidCounter++).padStart(12, "0")}`,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...item
          };
          rows.push(created);
          return {
            select() {
              return { single: async () => ({ data: created, error: null }) };
            }
          };
        },
        update(payload) {
          return {
            eq(col, val) {
              const idx = rows.findIndex((r) => r[col] === val);
              if (idx >= 0) {
                rows[idx] = { ...rows[idx], ...payload, updated_at: new Date().toISOString() };
              }
              return {
                select() {
                  return { single: async () => ({ data: rows[idx], error: null }) };
                }
              };
            }
          };
        },
        delete() {
          return {
            eq(col, val) {
              const idx = rows.findIndex((r) => r[col] === val);
              if (idx >= 0) rows.splice(idx, 1);
              return Promise.resolve({ error: null });
            }
          };
        }
      };
    },
    storage: {
      from() {
        return {
          remove: async (paths) => {
            removedPaths.push(...paths);
            return { error: null };
          }
        };
      }
    }
  };
}

describe("Certificate Data Integrity, Merge, CRUD & Recovery", () => {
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
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("merges 1 cloud certificate with 13 existing IndexedDB certificates so total is 14 (no disappearance, no duplicates)", async () => {
    const cloudInitial = [
      {
        id: "70ea41de-58c4-4c78-92cc-af649d0cf0d9",
        title: "Applied Accelerated Artificial Intelligence",
        issuing_organization: "NPTEL",
        issue_date: "2026",
        category: "Advanced AI",
        file_url: "https://example.supabase.co/storage/v1/object/public/portfolio-certificates/aaai.pdf",
        file_type: "application/pdf",
        storage_path: "aaai.pdf",
        thumbnail_url: "",
        thumbnail_storage_path: "",
        display_order: 14,
        is_published: true
      }
    ];
    const mockSb = createCertSupabaseMock({ initialCloudRows: cloudInitial });
    vi.spyOn(cmsClient, "isSupabaseConfigured").mockReturnValue(true);
    vi.spyOn(cmsClient, "getSupabaseClient").mockReturnValue(mockSb);

    const all = await fetchCertificates({ publishedOnly: true });
    expect(all).toHaveLength(14);
    expect(all.some((c) => c.title.includes("Applied Accelerated Artificial Intelligence"))).toBe(true);
    expect(all.some((c) => c.title === "Large Language Models")).toBe(true);
  });

  it("preserves existing IndexedDB certificates if cloud retrieval fails", async () => {
    const mockSb = createCertSupabaseMock({ failSelect: true });
    vi.spyOn(cmsClient, "isSupabaseConfigured").mockReturnValue(true);
    vi.spyOn(cmsClient, "getSupabaseClient").mockReturnValue(mockSb);

    const list = await fetchCertificates({ publishedOnly: true });
    expect(list).toHaveLength(13);
  });

  it("performs non-destructive INSERT, single-record edit + file replace, unpublish, and single-record delete", async () => {
    const mockSb = createCertSupabaseMock();
    vi.spyOn(cmsClient, "isSupabaseConfigured").mockReturnValue(true);
    vi.spyOn(cmsClient, "getSupabaseClient").mockReturnValue(mockSb);
    vi.spyOn(authService, "requireAdminAuthorization").mockResolvedValue({
      mode: "SUPABASE_ADMIN",
      userId: "admin-1",
      email: "admin@manufolio.dev"
    });

    // 1. Initial: 13 local certificates
    expect(await fetchCertificates({ publishedOnly: true })).toHaveLength(13);

    // 2. Upload 1 new certificate -> count becomes 14
    const created = await upsertCertificate({
      id: null,
      title: "Applied Accelerated Artificial Intelligence",
      issuingOrganization: "NPTEL",
      issueDate: "2026",
      category: "Advanced AI",
      fileUrl: "https://example.supabase.co/storage/v1/object/public/portfolio-certificates/orig.pdf",
      storagePath: "orig.pdf",
      fileType: "application/pdf",
      displayOrder: 14,
      isPublished: true
    });
    expect(mockSb.__rows).toHaveLength(1);
    expect(await fetchCertificates({ publishedOnly: true })).toHaveLength(14);

    // 3. Edit certificate + replace PDF -> count stays 14 and ONLY replaced storage path is cleaned up
    const updated = await upsertCertificate({
      ...created,
      title: "Applied Accelerated AI (Edited)",
      fileUrl: "https://example.supabase.co/storage/v1/object/public/portfolio-certificates/replaced.pdf",
      storagePath: "replaced.pdf"
    });
    expect(updated.title).toBe("Applied Accelerated AI (Edited)");
    expect(mockSb.__removedPaths).toEqual(["orig.pdf"]);
    expect(await fetchCertificates({ publishedOnly: true })).toHaveLength(14);

    // 4. Unpublish hides ONLY that certificate publicly while keeping all 14 in admin list
    await upsertCertificate({ ...updated, isPublished: false });
    expect(await fetchCertificates({ publishedOnly: true })).toHaveLength(13);
    expect(await fetchCertificates({ publishedOnly: false })).toHaveLength(14);

    // 5. Delete ONLY that selected cloud certificate -> count returns cleanly to 13
    await removeCertificateRecord(updated);
    expect(mockSb.__rows).toHaveLength(0);
    expect(mockSb.__removedPaths).toContain("replaced.pdf");
    expect(await fetchCertificates({ publishedOnly: false })).toHaveLength(13);
  });
});
