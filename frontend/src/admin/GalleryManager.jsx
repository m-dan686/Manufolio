import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import {
  FiPlus,
  FiTrash2,
  FiEdit2,
  FiEye,
  FiEyeOff,
  FiUploadCloud,
  FiX,
  FiRefreshCw,
  FiStar,
  FiCalendar,
  FiMapPin,
  FiLayers,
  FiSave
} from "react-icons/fi";
import {
  GALLERY_CATEGORIES,
  GALLERY_ROLES,
  MAX_GALLERY_IMAGE_BYTES,
  validateGalleryImageFile,
  fetchGalleryItems,
  createMultipleGalleryItems,
  updateGalleryItem,
  replaceGalleryImage,
  deleteGalleryItem,
  publishGalleryItem,
  unpublishGalleryItem
} from "../services/cms/galleryService";
import { savePortfolioSettings } from "../services/settingsService";
import { usePortfolio } from "../context/PortfolioContext";
import ConfirmDialog from "../components/modals/ConfirmDialog";
import { formatBytes } from "../utils/formatting";

const GalleryLightbox = lazy(() => import("../components/modals/GalleryLightbox"));

const defaultMeta = {
  title: "",
  category: "Hackathons",
  customCategory: "",
  description: "",
  eventDate: "",
  location: "",
  eventRole: "Participant",
  customRole: "",
  caption: "",
  displayOrder: 1,
  isFeatured: false,
  isPublished: true,
  groupMode: "new_shared",
  existingEventId: ""
};

const GalleryManager = () => {
  const { settings, refreshPortfolioData } = usePortfolio();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Section header intro editor
  const [galleryTitle, setGalleryTitle] = useState(settings?.galleryTitle || "Events & Experiences");
  const [galleryDesc, setGalleryDesc] = useState(
    settings?.galleryDescription ||
      "A collection of my technical journey, event participations, leadership experiences, coordination responsibilities, workshops, and memorable milestones."
  );
  const [savingIntro, setSavingIntro] = useState(false);

  // Filters & sorting
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");

  // Upload queue modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [queue, setQueue] = useState([]); // [{ id, file, previewUrl, customTitle }]
  const [meta, setMeta] = useState(defaultMeta);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(null);
  const [failedQueue, setFailedQueue] = useState([]);

  // Edit state
  const [editingItem, setEditingItem] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [replacementFile, setReplacementFile] = useState(null);
  const [replacementPreview, setReplacementPreview] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Preview & Delete
  const [previewIdx, setPreviewIdx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchGalleryItems();
      setItems(list);
    } catch (err) {
      setError(err.message || "Unable to fetch gallery items.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    if (settings?.galleryTitle) setGalleryTitle(settings.galleryTitle);
    if (settings?.galleryDescription) setGalleryDesc(settings.galleryDescription);
  }, [settings?.galleryTitle, settings?.galleryDescription]);

  // Stats & Event Groups
  const stats = useMemo(() => {
    const published = items.filter((i) => i.isPublished).length;
    const drafts = items.length - published;
    const categoryCounts = {};
    items.forEach((i) => {
      const cat = i.category || "Other Experiences";
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });
    return { total: items.length, published, drafts, categoryCounts };
  }, [items]);

  const existingGroups = useMemo(() => {
    const map = new Map();
    items.forEach((item) => {
      if (item.eventId && !map.has(item.eventId)) {
        map.set(item.eventId, item.title);
      }
    });
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = items.filter((item) => {
      if (categoryFilter !== "All" && item.category !== categoryFilter) return false;
      if (statusFilter === "published" && !item.isPublished) return false;
      if (statusFilter === "draft" && item.isPublished) return false;
      if (!q) return true;
      return [item.title, item.description, item.category, item.location, item.eventRole, item.caption]
        .filter(Boolean)
        .some((f) => String(f).toLowerCase().includes(q));
    });

    const sorted = [...list];
    if (sortBy === "newest") {
      sorted.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else if (sortBy === "oldest") {
      sorted.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    } else {
      sorted.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    }
    return sorted;
  }, [items, searchTerm, categoryFilter, statusFilter, sortBy]);

  const clearQueuePreviews = (list) => {
    list.forEach((q) => {
      if (q.previewUrl) URL.revokeObjectURL(q.previewUrl);
    });
  };

  const handleFilesSelected = (fileList) => {
    setError("");
    const incoming = Array.from(fileList || []);
    const validEntries = [];
    const errors = [];

    incoming.forEach((file, idx) => {
      const check = validateGalleryImageFile(file, MAX_GALLERY_IMAGE_BYTES);
      if (!check.valid) {
        errors.push(check.error);
      } else {
        validEntries.push({
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          previewUrl: typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(file) : "",
          customTitle: ""
        });
      }
    });

    if (errors.length > 0) setError(errors.join(" "));
    if (validEntries.length > 0) {
      setQueue((prev) => [...prev, ...validEntries]);
    }
  };

  const handleRemoveQueueItem = (queueId) => {
    setQueue((prev) => {
      const target = prev.find((q) => q.id === queueId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((q) => q.id !== queueId);
    });
  };

  const handleReplaceQueueItem = (queueId, file) => {
    if (!file) return;
    const check = validateGalleryImageFile(file, MAX_GALLERY_IMAGE_BYTES);
    if (!check.valid) {
      setError(check.error);
      return;
    }
    setQueue((prev) =>
      prev.map((q) => {
        if (q.id !== queueId) return q;
        if (q.previewUrl) URL.revokeObjectURL(q.previewUrl);
        return {
          ...q,
          file,
          previewUrl: typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(file) : ""
        };
      })
    );
  };

  const executeBatchUpload = async (entriesToUpload) => {
    const resolvedCategory =
      meta.category === "__custom__" ? meta.customCategory.trim() || "Other Experiences" : meta.category;
    const resolvedRole = meta.eventRole === "Other" ? meta.customRole.trim() || "Other" : meta.eventRole;

    if (!meta.title.trim() && entriesToUpload.some((e) => !e.customTitle?.trim())) {
      setError("Event title is required.");
      return;
    }

    setError("");
    setNotice("");
    setUploading(true);
    setProgress({ completed: 0, failed: 0, total: entriesToUpload.length, currentFile: "" });

    try {
      const sharedEventId =
        meta.groupMode === "existing" && meta.existingEventId
          ? meta.existingEventId
          : meta.groupMode === "none"
          ? null
          : undefined; // auto-generate shared UUID if >1 file in batch

      const prepared = entriesToUpload.map((q, idx) => ({
        id: q.id,
        file: q.file,
        metadata: {
          title: (q.customTitle || meta.title).trim(),
          category: resolvedCategory,
          description: meta.description.trim(),
          eventDate: meta.eventDate,
          location: meta.location.trim(),
          eventRole: resolvedRole,
          caption: meta.caption.trim(),
          displayOrder: Number(meta.displayOrder || 1) + idx,
          isFeatured: meta.isFeatured,
          isPublished: meta.isPublished,
          eventId: meta.groupMode === "existing" ? meta.existingEventId : undefined
        }
      }));

      let completedCount = 0;
      let failedCount = 0;
      const result = await createMultipleGalleryItems(prepared, {
        sharedEventId,
        onItemProgress: (evt) => {
          if (evt.status === "done") completedCount += 1;
          if (evt.status === "failed") failedCount += 1;
          setProgress({
            completed: completedCount,
            failed: failedCount,
            total: evt.total,
            currentFile: evt.filename
          });
        }
      });

      await loadItems();
      await refreshPortfolioData();

      if (result.failed.length > 0) {
        setFailedQueue(result.failed);
        setError(
          `Uploaded ${result.succeeded.length} photograph(s), but ${result.failed.length} failed. Review errors and click Retry Failed.`
        );
      } else {
        setFailedQueue([]);
        clearQueuePreviews(queue);
        setQueue([]);
        setMeta({ ...defaultMeta, displayOrder: items.length + result.succeeded.length + 1 });
        setUploadOpen(false);
        setNotice(
          `Successfully uploaded and saved ${result.succeeded.length} independent gallery photograph(s).`
        );
      }
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleOpenEdit = (item) => {
    const isStdCategory = GALLERY_CATEGORIES.includes(item.category);
    const isStdRole = GALLERY_ROLES.includes(item.eventRole);
    setEditingItem(item);
    setEditForm({
      title: item.title || "",
      category: isStdCategory ? item.category : "__custom__",
      customCategory: isStdCategory ? "" : item.category || "",
      description: item.description || "",
      eventDate: item.eventDate || "",
      location: item.location || "",
      eventRole: isStdRole ? item.eventRole : item.eventRole ? "Other" : "Participant",
      customRole: isStdRole ? "" : item.eventRole || "",
      caption: item.caption || "",
      displayOrder: item.displayOrder ?? 0,
      isFeatured: Boolean(item.isFeatured),
      isPublished: Boolean(item.isPublished),
      eventId: item.eventId || ""
    });
    setReplacementFile(null);
    setReplacementPreview("");
    setError("");
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingItem || !editForm) return;
    setError("");
    setNotice("");
    setSavingEdit(true);

    try {
      const resolvedCategory =
        editForm.category === "__custom__" ? editForm.customCategory.trim() || "Other Experiences" : editForm.category;
      const resolvedRole =
        editForm.eventRole === "Other" ? editForm.customRole.trim() || "Other" : editForm.eventRole;

      const payload = {
        ...editForm,
        category: resolvedCategory,
        eventRole: resolvedRole
      };

      if (replacementFile) {
        await replaceGalleryImage(editingItem.id, replacementFile, payload);
      } else {
        await updateGalleryItem(editingItem.id, payload);
      }

      if (replacementPreview) URL.revokeObjectURL(replacementPreview);
      setEditingItem(null);
      setEditForm(null);
      setReplacementFile(null);
      setReplacementPreview("");
      await loadItems();
      await refreshPortfolioData();
      setNotice(`Updated "${payload.title}" cleanly.`);
    } catch (err) {
      setError(err.message || "Unable to save changes.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleTogglePublish = async (item) => {
    setError("");
    setNotice("");
    try {
      if (item.isPublished) {
        await unpublishGalleryItem(item.id);
        setNotice(`Moved "${item.title}" to Draft (hidden from public gallery).`);
      } else {
        await publishGalleryItem(item.id);
        setNotice(`Published "${item.title}" to the public gallery.`);
      }
      await loadItems();
      await refreshPortfolioData();
    } catch (err) {
      setError(err.message || "Unable to update publish state.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError("");
    setNotice("");
    try {
      const res = await deleteGalleryItem(deleteTarget.id);
      setDeleteTarget(null);
      await loadItems();
      await refreshPortfolioData();
      if (res.storageWarning) {
        setError(res.storageWarning);
      } else {
        setNotice(`Deleted "${deleteTarget.title}" and cleaned up unused storage object.`);
      }
    } catch (err) {
      setError(err.message || "Failed to delete photograph.");
      setDeleteTarget(null);
    }
  };

  const handleSaveIntro = async (e) => {
    e.preventDefault();
    setSavingIntro(true);
    setError("");
    setNotice("");
    try {
      await savePortfolioSettings({
        ...settings,
        galleryTitle: galleryTitle.trim() || "Events & Experiences",
        galleryDescription: galleryDesc.trim()
      });
      await refreshPortfolioData();
      setNotice("Saved public Gallery section heading & description.");
    } catch (err) {
      setError(err.message || "Unable to save section heading.");
    } finally {
      setSavingIntro(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-[var(--orange)]">
            Event Photography CMS
          </span>
          <h1 className="text-3xl font-extrabold mt-1">
            Gallery <span className="text-[var(--green)]">Manager</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Upload single or multi-photo event albums to Supabase Storage (<code className="font-mono">portfolio-gallery</code>), manage metadata, and publish cleanly.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setUploadOpen((v) => !v);
            setMeta({ ...defaultMeta, displayOrder: items.length + 1 });
            setError("");
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-[#0B0D0C] border-none cursor-pointer"
          style={{ backgroundColor: "var(--orange-solid)" }}
        >
          <FiPlus /> {uploadOpen ? "Close Uploader" : "Upload Photographs"}
        </button>
      </header>

      {/* Gallery Dashboard Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border" style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}>
          <span className="text-[0.65rem] font-mono uppercase text-[var(--text-muted)]">Total Photographs</span>
          <div className="text-2xl font-extrabold mt-1">{stats.total}</div>
        </div>
        <div className="p-4 rounded-2xl border" style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}>
          <span className="text-[0.65rem] font-mono uppercase text-[var(--green)]">Published</span>
          <div className="text-2xl font-extrabold mt-1 text-[var(--green)]">{stats.published}</div>
        </div>
        <div className="p-4 rounded-2xl border" style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}>
          <span className="text-[0.65rem] font-mono uppercase text-[var(--orange)]">Drafts</span>
          <div className="text-2xl font-extrabold mt-1 text-[var(--orange)]">{stats.drafts}</div>
        </div>
        <div className="p-4 rounded-2xl border" style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}>
          <span className="text-[0.65rem] font-mono uppercase text-[var(--text-muted)]">Categories Used</span>
          <div className="text-2xl font-extrabold mt-1">{Object.keys(stats.categoryCounts).length}</div>
        </div>
      </section>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl text-xs font-mono text-red-400 bg-red-500/10 border border-red-500/30">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl text-xs font-mono border border-[var(--green)] bg-[var(--green-soft)] text-[var(--green)]">
          {notice}
        </div>
      )}

      {/* Multi-Photo Upload Form */}
      {uploadOpen && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (queue.length === 0) {
              setError("Select at least one JPG, PNG, WEBP, or AVIF photograph.");
              return;
            }
            executeBatchUpload(queue);
          }}
          className="rounded-2xl p-6 border-2 border-[var(--green)] space-y-5"
          style={{ backgroundColor: "var(--card-bg)" }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <FiUploadCloud className="text-[var(--green)]" /> Upload Event Photographs
            </h2>
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="p-2 rounded-lg bg-transparent border-none text-[var(--text-primary)] cursor-pointer"
              aria-label="Close upload form"
            >
              <FiX />
            </button>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">
                Event Title *
              </label>
              <input
                type="text"
                value={meta.title}
                onChange={(e) => setMeta({ ...meta, title: e.target.value })}
                placeholder="PEC Hacks 2.0 / Technical Workshop..."
                className="w-full px-3 py-2 text-sm"
                required={queue.some((q) => !q.customTitle)}
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">
                Category *
              </label>
              <select
                value={meta.category}
                onChange={(e) => setMeta({ ...meta, category: e.target.value })}
                className="w-full px-3 py-2 text-sm"
              >
                {GALLERY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
                <option value="__custom__">+ Custom Category</option>
              </select>
              {meta.category === "__custom__" && (
                <input
                  type="text"
                  value={meta.customCategory}
                  onChange={(e) => setMeta({ ...meta, customCategory: e.target.value })}
                  placeholder="Enter custom category"
                  className="w-full px-3 py-2 text-xs mt-2"
                  required
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">
                Event Role / Participation
              </label>
              <select
                value={meta.eventRole}
                onChange={(e) => setMeta({ ...meta, eventRole: e.target.value })}
                className="w-full px-3 py-2 text-sm"
              >
                {GALLERY_ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              {meta.eventRole === "Other" && (
                <input
                  type="text"
                  value={meta.customRole}
                  onChange={(e) => setMeta({ ...meta, customRole: e.target.value })}
                  placeholder="Specify role..."
                  className="w-full px-3 py-2 text-xs mt-2"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">
                Event Date
              </label>
              <input
                type="date"
                value={meta.eventDate}
                onChange={(e) => setMeta({ ...meta, eventDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">
                Location
              </label>
              <input
                type="text"
                value={meta.location}
                onChange={(e) => setMeta({ ...meta, location: e.target.value })}
                placeholder="Coimbatore / SKCT Campus"
                className="w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">
                Event Grouping
              </label>
              <select
                value={meta.groupMode}
                onChange={(e) => setMeta({ ...meta, groupMode: e.target.value })}
                className="w-full px-3 py-2 text-sm"
              >
                <option value="new_shared">Group batch under new Event ID</option>
                {existingGroups.length > 0 && (
                  <option value="existing">Attach to existing Event Group</option>
                )}
                <option value="none">Standalone (no shared Event ID)</option>
              </select>
              {meta.groupMode === "existing" && (
                <select
                  value={meta.existingEventId}
                  onChange={(e) => setMeta({ ...meta, existingEventId: e.target.value })}
                  className="w-full px-3 py-2 text-xs mt-2"
                >
                  <option value="">Select event group...</option>
                  {existingGroups.map((g) => (
                    <option key={g.id} value={g.id}>{g.label}</option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Caption</label>
              <input
                type="text"
                value={meta.caption}
                onChange={(e) => setMeta({ ...meta, caption: e.target.value })}
                placeholder="Short one-line caption"
                className="w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Starting Display Order</label>
              <input
                type="number"
                min={0}
                value={meta.displayOrder}
                onChange={(e) => setMeta({ ...meta, displayOrder: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">
              Event Description
            </label>
            <textarea
              rows={2}
              value={meta.description}
              onChange={(e) => setMeta({ ...meta, description: e.target.value })}
              placeholder="Highlights, responsibilities, outcomes..."
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          {/* Multi-File Drop / Select */}
          <div className="p-4 rounded-xl border border-dashed border-[var(--border-neutral)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono text-[var(--text-secondary)]">
                Select one or multiple photographs (JPG, PNG, WEBP, AVIF · max 10 MB each). Each photo creates an independent DB record.
              </div>
              <label className="px-4 py-2 rounded-xl border border-[var(--green)] text-[var(--green)] text-xs font-mono font-bold cursor-pointer inline-flex items-center gap-2">
                <FiPlus /> Choose Images
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif"
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = "";
                  }}
                  className="sr-only"
                />
              </label>
            </div>

            {queue.length > 0 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                {queue.map((q) => (
                  <div
                    key={q.id}
                    className="p-2.5 rounded-xl border flex flex-col gap-2"
                    style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
                  >
                    <div className="aspect-[16/10] w-full rounded-lg overflow-hidden bg-black/40 relative">
                      {q.previewUrl && (
                        <img src={q.previewUrl} alt={q.file.name} className="w-full h-full object-cover" />
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveQueueItem(q.id)}
                        className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/80 text-white hover:text-red-400 border-none cursor-pointer"
                        aria-label={`Remove ${q.file.name}`}
                      >
                        <FiX />
                      </button>
                    </div>
                    <div className="text-[0.7rem] font-mono truncate text-[var(--text-primary)]">
                      {q.file.name}
                    </div>
                    <div className="flex items-center justify-between text-[0.65rem] font-mono text-[var(--text-muted)]">
                      <span>{formatBytes(q.file.size)}</span>
                      <label className="text-[var(--orange)] cursor-pointer hover:underline">
                        Replace
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          onChange={(e) => handleReplaceQueueItem(q.id, e.target.files?.[0])}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={q.customTitle}
                      onChange={(e) =>
                        setQueue((prev) =>
                          prev.map((item) =>
                            item.id === q.id ? { ...item, customTitle: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Optional per-photo title..."
                      className="w-full px-2 py-1 text-xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {progress && (
            <div className="p-3.5 rounded-xl border space-y-1.5 text-xs font-mono" style={{ borderColor: "var(--border-neutral)" }}>
              <div className="flex justify-between">
                <span>
                  Uploading: <strong>{progress.currentFile || "..."}</strong>
                </span>
                <span>
                  {progress.completed} done / {progress.failed} failed ({progress.total} total)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-black/30 overflow-hidden">
                <div
                  className="h-full bg-[var(--green)] transition-all duration-200"
                  style={{
                    width: `${Math.round(((progress.completed + progress.failed) / Math.max(1, progress.total)) * 100)}%`
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-5 text-xs font-mono">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={meta.isPublished}
                  onChange={(e) => setMeta({ ...meta, isPublished: e.target.checked })}
                />
                Publish immediately
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={meta.isFeatured}
                  onChange={(e) => setMeta({ ...meta, isFeatured: e.target.checked })}
                />
                Featured photograph
              </label>
            </div>

            <div className="flex gap-2">
              {failedQueue.length > 0 && (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => executeBatchUpload(failedQueue.map((f) => f.entry))}
                  className="px-4 py-2 rounded-xl text-xs font-mono font-bold bg-[var(--orange)] text-[#0B0D0C] border-none cursor-pointer inline-flex items-center gap-1.5"
                >
                  <FiRefreshCw /> Retry Failed ({failedQueue.length})
                </button>
              )}
              <button
                type="submit"
                disabled={uploading || queue.length === 0}
                className="px-5 py-2 rounded-xl bg-[var(--green)] text-white text-xs font-mono font-bold border-none cursor-pointer disabled:opacity-50"
              >
                {uploading ? "Uploading..." : `Upload ${queue.length || ""} Photograph(s)`}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Edit Modal / Panel */}
      {editingItem && editForm && (
        <form
          onSubmit={handleSaveEdit}
          className="rounded-2xl p-6 border-2 border-[var(--orange)] space-y-4"
          style={{ backgroundColor: "var(--card-bg)" }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Edit Photograph: {editingItem.title}</h2>
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setEditForm(null);
              }}
              className="p-2 rounded-lg bg-transparent border-none text-[var(--text-primary)] cursor-pointer"
              aria-label="Cancel edit"
            >
              <FiX />
            </button>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Event Title *</label>
              <input
                type="text"
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                className="w-full px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Category *</label>
              <select
                value={editForm.category}
                onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                className="w-full px-3 py-2 text-sm"
              >
                {GALLERY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
                <option value="__custom__">+ Custom Category</option>
              </select>
              {editForm.category === "__custom__" && (
                <input
                  type="text"
                  value={editForm.customCategory}
                  onChange={(e) => setEditForm({ ...editForm, customCategory: e.target.value })}
                  className="w-full px-3 py-2 text-xs mt-2"
                  required
                />
              )}
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Role</label>
              <select
                value={editForm.eventRole}
                onChange={(e) => setEditForm({ ...editForm, eventRole: e.target.value })}
                className="w-full px-3 py-2 text-sm"
              >
                {GALLERY_ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              {editForm.eventRole === "Other" && (
                <input
                  type="text"
                  value={editForm.customRole}
                  onChange={(e) => setEditForm({ ...editForm, customRole: e.target.value })}
                  className="w-full px-3 py-2 text-xs mt-2"
                />
              )}
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Date</label>
              <input
                type="date"
                value={editForm.eventDate}
                onChange={(e) => setEditForm({ ...editForm, eventDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Location</label>
              <input
                type="text"
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                className="w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Display Order</label>
              <input
                type="number"
                value={editForm.displayOrder}
                onChange={(e) => setEditForm({ ...editForm, displayOrder: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Caption</label>
            <input
              type="text"
              value={editForm.caption}
              onChange={(e) => setEditForm({ ...editForm, caption: e.target.value })}
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-[var(--text-muted)] mb-1">Description</label>
            <textarea
              rows={2}
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="p-4 rounded-xl border border-dashed border-[var(--border-neutral)] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src={replacementPreview || editingItem.thumbnailUrl || editingItem.imageUrl}
                alt={editingItem.title}
                className="w-20 h-14 object-cover rounded-lg bg-black/40"
              />
              <div className="text-xs font-mono text-[var(--text-secondary)]">
                {replacementFile
                  ? `Replacing with: ${replacementFile.name} (${formatBytes(replacementFile.size)})`
                  : "Keep current photograph or select a replacement image."}
              </div>
            </div>
            <label className="px-3.5 py-2 rounded-xl border border-[var(--orange)] text-[var(--orange)] text-xs font-mono font-bold cursor-pointer">
              Replace Image
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const chk = validateGalleryImageFile(f);
                  if (!chk.valid) {
                    setError(chk.error);
                    return;
                  }
                  if (replacementPreview) URL.revokeObjectURL(replacementPreview);
                  setReplacementFile(f);
                  setReplacementPreview(
                    typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(f) : ""
                  );
                }}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex gap-5 text-xs font-mono">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.isPublished}
                  onChange={(e) => setEditForm({ ...editForm, isPublished: e.target.checked })}
                />
                Published publicly
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.isFeatured}
                  onChange={(e) => setEditForm({ ...editForm, isFeatured: e.target.checked })}
                />
                Featured
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setEditForm(null);
                }}
                className="px-4 py-2 rounded-xl border border-[var(--border-neutral)] text-xs font-mono bg-transparent text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-5 py-2 rounded-xl bg-[var(--green)] text-white text-xs font-mono font-bold border-none cursor-pointer disabled:opacity-50"
              >
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Search, Filter & Sort Toolbar */}
      <div
        className="p-4 rounded-2xl border flex flex-col lg:flex-row gap-3 lg:items-center justify-between"
        style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
      >
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search gallery photos, event titles, locations..."
          className="px-3.5 py-2 text-xs font-mono flex-1 max-w-md"
        />

        <div className="flex flex-wrap gap-2 items-center">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs font-mono px-2.5 py-1.5"
            aria-label="Filter gallery by category"
          >
            <option value="All">All Categories</option>
            {Array.from(new Set([...GALLERY_CATEGORIES, ...items.map((i) => i.category).filter(Boolean)])).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs font-mono px-2.5 py-1.5"
            aria-label="Filter gallery by status"
          >
            <option value="all">All Status</option>
            <option value="published">Published Only</option>
            <option value="draft">Drafts Only</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="text-xs font-mono px-2.5 py-1.5"
            aria-label="Sort gallery items"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="order">Display Order</option>
          </select>
        </div>
      </div>

      {/* Gallery Grid */}
      {loading ? (
        <div className="p-10 text-center text-xs font-mono text-[var(--text-muted)]">Loading event gallery...</div>
      ) : filteredItems.length === 0 ? (
        <div
          className="p-10 rounded-2xl border text-center text-sm font-mono text-[var(--text-muted)]"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          No gallery photographs found. Click &ldquo;Upload Photographs&rdquo; to add real event photos.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map((item, idx) => (
            <article
              key={item.id}
              className="rounded-2xl overflow-hidden border flex flex-col justify-between"
              style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
            >
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden bg-black/40 relative">
                  <img
                    src={item.thumbnailUrl || item.imageUrl}
                    alt={item.title}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <span
                    className="absolute top-2 left-2 px-2 py-0.5 rounded text-[0.6rem] font-mono font-bold uppercase"
                    style={{
                      backgroundColor: item.isPublished ? "rgba(21,150,92,0.9)" : "rgba(242,140,40,0.9)",
                      color: "#0B0D0C"
                    }}
                  >
                    {item.isPublished ? "Published" : "Draft"}
                  </span>
                  {item.isFeatured && (
                    <span className="absolute top-2 right-2 p-1 rounded-full bg-black/80 text-[var(--orange)]" title="Featured">
                      <FiStar className="text-xs" />
                    </span>
                  )}
                </div>

                <div className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-[0.65rem] font-mono text-[var(--green)]">
                    <span>{item.category}</span>
                    <span className="text-[var(--text-muted)]">#{item.displayOrder}</span>
                  </div>
                  <h3 className="font-bold text-sm line-clamp-2">{item.title}</h3>
                  {(item.eventDate || item.location) && (
                    <div className="flex flex-wrap gap-2 text-[0.68rem] font-mono text-[var(--text-muted)]">
                      {item.eventDate && (
                        <span className="inline-flex items-center gap-1">
                          <FiCalendar /> {item.eventDate}
                        </span>
                      )}
                      {item.location && (
                        <span className="inline-flex items-center gap-1">
                          <FiMapPin /> {item.location}
                        </span>
                      )}
                    </div>
                  )}
                  {item.eventId && (
                    <span className="inline-flex items-center gap-1 text-[0.62rem] font-mono text-[var(--orange)]">
                      <FiLayers /> Event Group: {item.eventId.slice(0, 8)}
                    </span>
                  )}
                </div>
              </div>

              <div className="px-4 py-3 border-t flex items-center justify-between gap-2" style={{ borderColor: "var(--border-neutral)" }}>
                <button
                  type="button"
                  onClick={() => setPreviewIdx(idx)}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-neutral)] text-xs font-mono bg-transparent text-[var(--text-primary)] cursor-pointer inline-flex items-center gap-1"
                >
                  <FiEye /> Preview
                </button>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(item)}
                    className="p-2 rounded-lg border border-[var(--border-neutral)] bg-transparent text-[var(--text-secondary)] hover:text-[var(--green)] cursor-pointer"
                    title={item.isPublished ? "Unpublish" : "Publish"}
                    aria-label={item.isPublished ? `Unpublish ${item.title}` : `Publish ${item.title}`}
                  >
                    {item.isPublished ? <FiEyeOff /> : <FiEye />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(item)}
                    className="p-2 rounded-lg border border-[var(--border-neutral)] bg-transparent text-[var(--text-primary)] cursor-pointer"
                    aria-label={`Edit ${item.title}`}
                  >
                    <FiEdit2 />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="p-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 bg-transparent cursor-pointer"
                    aria-label={`Delete ${item.title}`}
                  >
                    <FiTrash2 />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Public Section Intro Customization */}
      <form
        onSubmit={handleSaveIntro}
        className="rounded-2xl border p-5 space-y-3"
        style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
      >
        <h3 className="text-sm font-bold uppercase font-mono text-[var(--text-secondary)]">
          Public Section Heading &amp; Description
        </h3>
        <div className="grid md:grid-cols-3 gap-3">
          <input
            type="text"
            value={galleryTitle}
            onChange={(e) => setGalleryTitle(e.target.value)}
            placeholder="Events & Experiences"
            className="px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={galleryDesc}
            onChange={(e) => setGalleryDesc(e.target.value)}
            placeholder="Gallery intro description..."
            className="px-3 py-2 text-sm md:col-span-2"
          />
        </div>
        <button
          type="submit"
          disabled={savingIntro}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-bold text-[#0B0D0C] border-none cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: "var(--green)" }}
        >
          <FiSave /> {savingIntro ? "Saving..." : "Save Gallery Heading"}
        </button>
      </form>

      <Suspense fallback={null}>
        {previewIdx !== null && (
          <GalleryLightbox
            items={filteredItems}
            activeIndex={previewIdx}
            onClose={() => setPreviewIdx(null)}
            onNavigate={(next) => setPreviewIdx(next)}
          />
        )}
      </Suspense>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Event Photograph?"
        message={`Delete "${deleteTarget?.title}"? Only this record and its unreferenced Storage object will be removed.`}
        confirmLabel="Delete"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default GalleryManager;
