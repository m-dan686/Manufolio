import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MemoryRouter } from "react-router-dom";
import * as cmsClient from "../services/cms/cmsClient";
import * as authService from "../services/cms/authService";
import {
  GALLERY_BUCKET,
  fetchGalleryItems,
  fetchPublishedGalleryItems,
  createGalleryItem,
  createMultipleGalleryItems,
  updateGalleryItem,
  replaceGalleryImage,
  publishGalleryItem,
  unpublishGalleryItem,
  deleteGalleryItem
} from "../services/cms/galleryService";
import Gallery from "../sections/Gallery";
import Navbar from "../components/navbar/Navbar";
import { ThemeProvider } from "../context/ThemeContext";
import * as PortfolioCtxModule from "../context/PortfolioContext";
import { resetDatabaseConnection } from "../database/db";
import { resetSeedCache } from "../database/seed";

function createGallerySupabaseMock({
  failUpload = false,
  failInsert = false,
  failUpdate = false,
  failStorageRemove = false
} = {}) {
  const rows = [];
  const storageObjects = new Map();
  let uuidSeq = 1;
  const nextId = () => `10000000-0000-4000-8000-${String(uuidSeq++).padStart(12, "0")}`;

  return {
    __rows: rows,
    __storage: storageObjects,
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: "admin-1", email: "admin@manufolio.dev" } } },
        error: null
      })
    },
    from(tableName) {
      if (tableName !== "gallery_items") {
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
            range: async (from, to) => ({ data: filtered.slice(from, to + 1), error: null }),
            then(resolve) {
              if (options?.head) {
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
            id: nextId(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...item
          };
          if (!failInsert) rows.push(created);
          return {
            select() {
              return {
                single: async () =>
                  failInsert
                    ? { data: null, error: { message: "Simulated DB insert error" } }
                    : { data: created, error: null }
              };
            }
          };
        },
        update(payload) {
          return {
            eq(col, val) {
              const idx = rows.findIndex((r) => r[col] === val);
              if (!failUpdate && idx >= 0) {
                rows[idx] = { ...rows[idx], ...payload, updated_at: new Date().toISOString() };
              }
              return {
                select() {
                  return {
                    single: async () =>
                      failUpdate
                        ? { data: null, error: { message: "Simulated DB update error" } }
                        : { data: rows[idx], error: null }
                  };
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
      from(bucket) {
        if (bucket !== GALLERY_BUCKET) {
          throw new Error(`Unexpected bucket: ${bucket}`);
        }
        return {
          upload: vi.fn(async (path, file) => {
            if (failUpload) return { error: { message: "Simulated upload error" } };
            storageObjects.set(path, { name: path.split("/").pop(), size: file.size || 100 });
            return { data: { path }, error: null };
          }),
          list: vi.fn(async (folder = "", opts = {}) => {
            const out = [];
            for (const [p, meta] of storageObjects.entries()) {
              if ((!folder || p.startsWith(`${folder}/`)) && (!opts.search || meta.name.includes(opts.search))) {
                out.push({ name: meta.name, id: p });
              }
            }
            return { data: out, error: null };
          }),
          getPublicUrl(path) {
            return { data: { publicUrl: `https://example.supabase.co/storage/v1/object/public/${bucket}/${path}` } };
          },
          remove: vi.fn(async (paths) => {
            if (failStorageRemove) return { error: { message: "Storage busy" } };
            paths.forEach((p) => storageObjects.delete(p));
            return { error: null };
          })
        };
      }
    }
  };
}

describe("Event Gallery CMS, Multi-Upload, Integrity & Public UI", () => {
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
    cleanup();
    ScrollTrigger.getAll().forEach((t) => t.kill());
    vi.restoreAllMocks();
  });

  it("executes 5-photo batch upload, single edit, image replace, unpublish, republish, and single delete safely", async () => {
    const mockSb = createGallerySupabaseMock();
    vi.spyOn(cmsClient, "isSupabaseConfigured").mockReturnValue(true);
    vi.spyOn(cmsClient, "getSupabaseClient").mockReturnValue(mockSb);
    vi.spyOn(authService, "requireAdminAuthorization").mockResolvedValue({
      mode: "SUPABASE_ADMIN",
      userId: "admin-1"
    });

    // 1. Upload 5 event photographs (even with identical filenames!) sharing one event group
    const entries = Array.from({ length: 5 }, (_, idx) => ({
      id: `q-${idx}`,
      file: new File([`photo-bytes-${idx}`], "hackathon-moment.jpg", { type: "image/jpeg" }),
      metadata: {
        title: `PEC Hacks 2.0 — Photo ${idx + 1}`,
        category: "Hackathons",
        description: "36-hour national hackathon build",
        eventDate: "2026-02-14",
        location: "Chennai",
        eventRole: "Participant",
        isPublished: true
      }
    }));

    const batchRes = await createMultipleGalleryItems(entries);
    expect(batchRes.failed).toHaveLength(0);
    expect(batchRes.succeeded).toHaveLength(5);
    expect(batchRes.sharedEventId).toBeTruthy();
    expect(mockSb.__rows).toHaveLength(5);
    expect(mockSb.__storage.size).toBe(5); // 5 unique paths inside portfolio-gallery
    expect((await fetchPublishedGalleryItems())).toHaveLength(5);

    // 2. Edit 1 photograph -> still 5 records
    const first = batchRes.succeeded[0];
    const edited = await updateGalleryItem(first.id, {
      ...first,
      title: "PEC Hacks 2.0 — Demo Pitch",
      location: "SKCT / Chennai"
    });
    expect(edited.title).toBe("PEC Hacks 2.0 — Demo Pitch");
    expect(await fetchGalleryItems()).toHaveLength(5);

    // 3. Replace 1 photograph -> still 5 records, new file added & old superseded file removed
    const oldPath = edited.imagePath;
    const replacementFile = new File(["new-image-bytes"], "replaced-pitch.webp", { type: "image/webp" });
    const replaced = await replaceGalleryImage(edited.id, replacementFile);
    expect(replaced.imagePath).not.toBe(oldPath);
    expect(mockSb.__storage.has(oldPath)).toBe(false);
    expect(mockSb.__storage.has(replaced.imagePath)).toBe(true);
    expect(await fetchGalleryItems()).toHaveLength(5);

    // 4. Unpublish 1 -> public shows 4, admin still sees 5
    await unpublishGalleryItem(replaced.id);
    expect(await fetchPublishedGalleryItems()).toHaveLength(4);
    expect(await fetchGalleryItems()).toHaveLength(5);

    // 5. Publish again -> public shows 5
    await publishGalleryItem(replaced.id);
    expect(await fetchPublishedGalleryItems()).toHaveLength(5);

    // 6. Delete 1 -> 4 remain in DB & Storage
    const delRes = await deleteGalleryItem(replaced.id);
    expect(delRes.deleted).toBe(true);
    expect(delRes.storageWarning).toBe("");
    expect(await fetchGalleryItems()).toHaveLength(4);
    expect(await fetchPublishedGalleryItems()).toHaveLength(4);
    expect(mockSb.__storage.size).toBe(4);
  });

  it("handles orphan cleanup on DB insert/update failure, rejects invalid files/unauth access, and reports storage warnings", async () => {
    vi.spyOn(cmsClient, "isSupabaseConfigured").mockReturnValue(true);

    // Unauthorized access blocked
    vi.spyOn(authService, "requireAdminAuthorization").mockRejectedValue(
      new Error("Administrator authentication required to perform this action.")
    );
    const validFile = new File(["img"], "event.webp", { type: "image/webp" });
    await expect(
      createGalleryItem({ title: "Unauthorized Event", category: "Hackathons" }, validFile)
    ).rejects.toThrow(/Administrator authentication required/i);

    // Invalid file type rejected cleanly
    vi.spyOn(authService, "requireAdminAuthorization").mockResolvedValue({ userId: "admin-1" });
    const badFile = new File(["binary"], "malware.exe", { type: "application/x-msdownload" });
    await expect(
      createGalleryItem({ title: "Bad", category: "Hackathons" }, badFile)
    ).rejects.toThrow(/Unsupported image format/i);

    // DB insert failure triggers Storage cleanup of uploaded orphan
    const failInsertMock = createGallerySupabaseMock({ failInsert: true });
    vi.spyOn(cmsClient, "getSupabaseClient").mockReturnValue(failInsertMock);
    await expect(
      createGalleryItem({ title: "Broken Insert", category: "Hackathons" }, validFile)
    ).rejects.toThrow(/Simulated DB insert error/i);
    expect(failInsertMock.__storage.size).toBe(0);

    // DB update failure during replace cleans up new orphan & preserves old row
    const failUpdateMock = createGallerySupabaseMock();
    vi.spyOn(cmsClient, "getSupabaseClient").mockReturnValue(failUpdateMock);
    const created = await createGalleryItem(
      { title: "Workshop", category: "Technical Workshops", isPublished: true },
      validFile
    );
    const origPath = created.imagePath;

    const failUpdateOnlyMock = createGallerySupabaseMock({ failUpdate: true });
    // Copy state over to failUpdateOnlyMock
    failUpdateOnlyMock.__rows.push(...failUpdateMock.__rows);
    for (const [k, v] of failUpdateMock.__storage.entries()) failUpdateOnlyMock.__storage.set(k, v);
    vi.spyOn(cmsClient, "getSupabaseClient").mockReturnValue(failUpdateOnlyMock);

    const newImg = new File(["new-bytes"], "new.webp", { type: "image/webp" });
    await expect(replaceGalleryImage(created.id, newImg)).rejects.toThrow(/Simulated DB update error/i);
    expect(failUpdateOnlyMock.__storage.size).toBe(1);
    expect(failUpdateOnlyMock.__storage.has(origPath)).toBe(true);

    // Delete warns cleanly when storage removal fails after DB delete
    const failRemoveMock = createGallerySupabaseMock({ failStorageRemove: true });
    failRemoveMock.__rows.push(...failUpdateMock.__rows);
    for (const [k, v] of failUpdateMock.__storage.entries()) failRemoveMock.__storage.set(k, v);
    vi.spyOn(cmsClient, "getSupabaseClient").mockReturnValue(failRemoveMock);
    const delWarn = await deleteGalleryItem(created.id);
    expect(delWarn.deleted).toBe(true);
    expect(delWarn.storageWarning).toMatch(/Storage cleanup failed/i);
  });

  it("renders public Navbar GALLERY link, empty state, category filters, search, and interactive Lightbox", async () => {
    const mockItems = [
      {
        id: "g-1",
        eventId: "ev-1",
        title: "PEC Hacks 2.0 Finals",
        category: "Hackathons",
        description: "Built AI prototype in 36 hours",
        location: "Chennai",
        eventDate: "2026-02-14",
        eventRole: "Participant",
        imageUrl: "https://example.supabase.co/storage/v1/object/public/portfolio-gallery/1.webp",
        thumbnailUrl: "https://example.supabase.co/storage/v1/object/public/portfolio-gallery/t1.webp",
        isPublished: true
      },
      {
        id: "g-2",
        eventId: "ev-2",
        title: "IGNITE Club Tech Talk",
        category: "Event Coordination",
        description: "Coordinated department workshop",
        location: "Coimbatore",
        eventDate: "2026-03-01",
        eventRole: "Coordinator",
        imageUrl: "https://example.supabase.co/storage/v1/object/public/portfolio-gallery/2.webp",
        thumbnailUrl: "https://example.supabase.co/storage/v1/object/public/portfolio-gallery/t2.webp",
        isPublished: true
      },
      {
        id: "g-draft",
        eventId: null,
        title: "Unpublished Draft Photo",
        category: "Achievements",
        imageUrl: "https://example.supabase.co/storage/v1/object/public/portfolio-gallery/draft.webp",
        isPublished: false
      }
    ];

    // 1. Empty state renders cleanly when 0 published photos
    vi.spyOn(PortfolioCtxModule, "usePortfolio").mockReturnValue({
      galleryItems: [mockItems[2]], // only draft
      settings: {}
    });
    const emptyView = render(
      <MemoryRouter>
        <ThemeProvider>
          <Navbar />
          <Gallery />
        </ThemeProvider>
      </MemoryRouter>
    );
    expect(screen.getAllByRole("button", { name: /GALLERY/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Event Gallery Coming Soon/i)).toBeInTheDocument();
    emptyView.unmount();

    // 2. Populated state renders ONLY published photos, filters, and opens Lightbox
    vi.spyOn(PortfolioCtxModule, "usePortfolio").mockReturnValue({
      galleryItems: mockItems,
      settings: {}
    });
    render(
      <MemoryRouter>
        <ThemeProvider>
          <Gallery />
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByText("PEC Hacks 2.0 Finals")).toBeInTheDocument();
    expect(screen.getByText("IGNITE Club Tech Talk")).toBeInTheDocument();
    expect(screen.queryByText("Unpublished Draft Photo")).not.toBeInTheDocument();

    // Category filtering
    fireEvent.click(screen.getByRole("button", { name: "Event Coordination" }));
    expect(screen.queryByText("PEC Hacks 2.0 Finals")).not.toBeInTheDocument();
    expect(screen.getByText("IGNITE Club Tech Talk")).toBeInTheDocument();

    // Search filtering under All
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    fireEvent.change(screen.getByLabelText(/Search gallery events/i), { target: { value: "Chennai" } });
    expect(screen.getByText("PEC Hacks 2.0 Finals")).toBeInTheDocument();
    expect(screen.queryByText("IGNITE Club Tech Talk")).not.toBeInTheDocument();

    // Clear search and open lightbox + navigate Next & Escape
    fireEvent.change(screen.getByLabelText(/Search gallery events/i), { target: { value: "" } });
    fireEvent.click(screen.getByText("PEC Hacks 2.0 Finals"));

    const dialog = await screen.findByRole("dialog", { name: "PEC Hacks 2.0 Finals" });
    expect(dialog).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: "IGNITE Club Tech Talk" })).toBeInTheDocument();
    });

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
