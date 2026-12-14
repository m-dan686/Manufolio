import { getSupabaseClient, isSupabaseConfigured } from "./cmsClient";
import { requireAdminAuthorization } from "./authService";
import { fetchAllSupabaseRows, isUuid } from "./mergeUtils";
import { STORE_NAMES } from "../../database/schema";
import { getRecordByKey, putRecord } from "../../database/db";
import { ensureDatabaseSeeded } from "../../database/seed";
import { storeUploadedFile, deleteStoredFile } from "../fileService";

export const GALLERY_BUCKET = "portfolio-gallery";
export const MAX_GALLERY_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB per photograph

export const GALLERY_CATEGORIES = [
  "Hackathons",
  "Event Coordination",
  "Event Participation",
  "Technical Workshops",
  "College Activities",
  "Leadership",
  "Achievements",
  "Other Experiences"
];

export const GALLERY_ROLES = [
  "Participant",
  "Organiser",
  "Coordinator",
  "Student Volunteer",
  "Club Secretary",
  "Team Member",
  "Speaker",
  "Other"
];

const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif"
]);
const ALLOWED_IMAGE_EXT = /\.(jpe?g|png|webp|avif)$/i;
const LOCAL_GALLERY_KEY = "local_gallery_items";

function sanitizeFilename(name) {
  return String(name || "photo.webp")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function generateUuid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function mapDbToGalleryItem(row) {
  const imageUrl = row.image_url || "";
  const thumbnailUrl = row.thumbnail_url || imageUrl;
  return {
    id: row.id,
    eventId: row.event_id || null,
    title: row.title || "",
    description: row.description || "",
    category: row.category || "Other Experiences",
    imagePath: row.image_path || "",
    imageUrl,
    thumbnailPath: row.thumbnail_path || "",
    thumbnailUrl,
    originalFilename: row.original_filename || "",
    mimeType: row.mime_type || "image/webp",
    fileSize: Number(row.file_size || 0),
    eventDate: row.event_date || "",
    location: row.location || "",
    eventRole: row.event_role || "",
    caption: row.caption || "",
    displayOrder: Number(row.display_order ?? 0),
    isFeatured: Boolean(row.is_featured),
    isPublished: Boolean(row.is_published),
    createdBy: row.created_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function validateGalleryImageFile(file, maxBytes = MAX_GALLERY_IMAGE_BYTES) {
  if (!file) return { valid: false, error: "Select an image photograph to upload." };
  if (file.size <= 0) return { valid: false, error: "Selected image file is empty." };
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `Image '${file.name}' exceeds ${(maxBytes / (1024 * 1024)).toFixed(0)} MB limit.`
    };
  }
  const type = String(file.type || "").toLowerCase();
  const hasAllowedType = ALLOWED_IMAGE_MIME.has(type) || ALLOWED_IMAGE_EXT.test(file.name || "");
  if (!hasAllowedType) {
    return {
      valid: false,
      error: `Unsupported image format for '${file.name}'. Allowed: JPG, JPEG, PNG, WEBP, AVIF.`
    };
  }
  return { valid: true };
}

export function validateGalleryMetadata(input) {
  const errors = {};
  if (!String(input?.title || "").trim()) {
    errors.title = "Event title is required.";
  }
  if (!String(input?.category || "").trim()) {
    errors.category = "Category is required.";
  }
  return errors;
}

/**
 * Generates an optimized WebP thumbnail client-side when Canvas 2D is supported.
 * Gracefully returns null in headless/jsdom environments or unsupported codecs.
 */
async function generateWebpThumbnailBlob(file, maxWidth = 720, quality = 0.8) {
  if (typeof document === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) {
    return null;
  }
  let objectUrl = "";
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image decode skipped"));
      el.src = objectUrl;
    });
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext?.("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/webp", quality));
  } catch {
    return null;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

async function verifyUploadedGalleryObject(supabase, storagePath) {
  const lastSlash = storagePath.lastIndexOf("/");
  const folder = lastSlash >= 0 ? storagePath.slice(0, lastSlash) : "";
  const filename = lastSlash >= 0 ? storagePath.slice(lastSlash + 1) : storagePath;

  const { data: listed, error } = await supabase.storage
    .from(GALLERY_BUCKET)
    .list(folder, { limit: 100, search: filename });

  if (error) {
    throw new Error(`Storage verification failed: ${error.message}`);
  }
  const found = (listed || []).some((entry) => entry.name === filename);
  if (!found) {
    throw new Error(`Uploaded object '${filename}' could not be verified in ${GALLERY_BUCKET}.`);
  }
}

async function isGalleryPathReferencedElsewhere(supabase, column, storagePath, excludeId) {
  if (!storagePath) return true;
  const { count, error } = await supabase
    .from("gallery_items")
    .select("id", { count: "exact", head: true })
    .eq(column, storagePath)
    .neq("id", excludeId);
  if (error) return true;
  return (count || 0) > 0;
}

export async function deleteGalleryStorageObject(paths = []) {
  const cleanPaths = Array.from(new Set((Array.isArray(paths) ? paths : [paths]).filter(Boolean)));
  if (cleanPaths.length === 0) return { removed: [], failedError: null };

  if (!isSupabaseConfigured()) {
    for (const id of cleanPaths) {
      await deleteStoredFile(id);
    }
    return { removed: cleanPaths, failedError: null };
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase.storage.from(GALLERY_BUCKET).remove(cleanPaths);
  if (error) {
    return { removed: [], failedError: error.message || "Storage cleanup failed." };
  }
  return { removed: cleanPaths, failedError: null };
}

/**
 * Uploads an event photograph (+ optimized WebP thumbnail when supported) to `portfolio-gallery`
 * under `gallery/{event-id}/{unique-filename}` and verifies persistence.
 */
export async function uploadGalleryImage(file, { eventId = null, maxBytes = MAX_GALLERY_IMAGE_BYTES, onProgress } = {}) {
  const fileCheck = validateGalleryImageFile(file, maxBytes);
  if (!fileCheck.valid) {
    throw new Error(fileCheck.error);
  }

  onProgress?.(10);

  if (!isSupabaseConfigured()) {
    const stored = await storeUploadedFile(file, { maxBytes });
    onProgress?.(100);
    return {
      imagePath: stored.id,
      imageUrl: stored.dataUrl,
      thumbnailPath: "",
      thumbnailUrl: stored.dataUrl,
      originalFilename: file.name,
      mimeType: stored.mimeType,
      fileSize: stored.size
    };
  }

  await requireAdminAuthorization();
  const supabase = getSupabaseClient();

  const eventFolder = isUuid(eventId) ? eventId : "general";
  const uniqueToken = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const sanitized = sanitizeFilename(file.name);
  const imagePath = `gallery/${eventFolder}/${uniqueToken}-${sanitized}`;

  onProgress?.(35);
  const { error: uploadErr } = await supabase.storage
    .from(GALLERY_BUCKET)
    .upload(imagePath, file, {
      cacheControl: "3600",
      contentType: file.type || "image/jpeg",
      upsert: false
    });

  if (uploadErr) {
    throw new Error(uploadErr.message || "Failed to upload photograph to Supabase Storage.");
  }

  onProgress?.(60);
  await verifyUploadedGalleryObject(supabase, imagePath);
  const { data: fullUrlData } = supabase.storage.from(GALLERY_BUCKET).getPublicUrl(imagePath);

  // Best-effort optimized WebP thumbnail
  let thumbnailPath = "";
  let thumbnailUrl = fullUrlData?.publicUrl || "";
  const thumbBlob = await generateWebpThumbnailBlob(file);
  if (thumbBlob && thumbBlob.size > 0 && thumbBlob.size < file.size) {
    const baseWithoutExt = sanitized.replace(/\.[^.]+$/, "");
    const candidateThumbPath = `gallery/${eventFolder}/thumbs/${uniqueToken}-${baseWithoutExt}.webp`;
    const { error: thumbErr } = await supabase.storage
      .from(GALLERY_BUCKET)
      .upload(candidateThumbPath, thumbBlob, {
        cacheControl: "3600",
        contentType: "image/webp",
        upsert: false
      });

    if (!thumbErr) {
      const { data: thumbUrlData } = supabase.storage.from(GALLERY_BUCKET).getPublicUrl(candidateThumbPath);
      thumbnailPath = candidateThumbPath;
      thumbnailUrl = thumbUrlData?.publicUrl || thumbnailUrl;
    }
  }

  onProgress?.(100);
  return {
    imagePath,
    imageUrl: fullUrlData?.publicUrl || "",
    thumbnailPath,
    thumbnailUrl,
    originalFilename: file.name,
    mimeType: file.type || "image/jpeg",
    fileSize: file.size
  };
}

async function readLocalGallery() {
  await ensureDatabaseSeeded();
  const rec = await getRecordByKey(STORE_NAMES.SETTINGS, LOCAL_GALLERY_KEY);
  return Array.isArray(rec?.value) ? rec.value : [];
}

async function writeLocalGallery(items) {
  await ensureDatabaseSeeded();
  await putRecord(STORE_NAMES.SETTINGS, { key: LOCAL_GALLERY_KEY, value: items });
}

function applyClientFiltersAndSort(items, { publishedOnly, category, search, eventId } = {}) {
  let result = [...(items || [])];
  if (publishedOnly) {
    result = result.filter((item) => item.isPublished === true);
  }
  if (category && category !== "All") {
    result = result.filter((item) => item.category === category);
  }
  if (eventId) {
    result = result.filter((item) => item.eventId === eventId);
  }
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    result = result.filter((item) =>
      [item.title, item.description, item.category, item.location, item.eventRole, item.caption]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    );
  }

  result.sort((a, b) => {
    const orderDiff = (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
    if (orderDiff !== 0) return orderDiff;
    const dateA = new Date(a.eventDate || a.createdAt || 0).getTime();
    const dateB = new Date(b.eventDate || b.createdAt || 0).getTime();
    return dateB - dateA;
  });

  return result;
}

export async function fetchGalleryItems(filters = {}) {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    try {
      const rows = await fetchAllSupabaseRows((from, to) => {
        let query = supabase.from("gallery_items").select("*");
        if (filters.publishedOnly) {
          query = query.eq("is_published", true);
        }
        return query
          .order("display_order", { ascending: true })
          .order("event_date", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false })
          .range(from, to);
      });

      return applyClientFiltersAndSort(rows.map(mapDbToGalleryItem), filters);
    } catch (err) {
      const msg = String(err?.message || "");
      const code = String(err?.code || "").toUpperCase();
      if (code === "PGRST205" || code === "42P01" || /schema cache|does not exist/i.test(msg)) {
        throw new Error(
          "Event Gallery table is not created in Supabase yet. Run supabase/migrations/003_event_gallery.sql in Supabase SQL Editor."
        );
      }
      throw err;
    }
  }

  const localItems = await readLocalGallery();
  return applyClientFiltersAndSort(localItems, filters);
}

export async function fetchPublishedGalleryItems(filters = {}) {
  return fetchGalleryItems({ ...filters, publishedOnly: true });
}

export async function fetchGalleryItemById(id) {
  if (!id) throw new Error("Gallery item ID is required.");
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("gallery_items").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapDbToGalleryItem(data) : null;
  }

  const local = await readLocalGallery();
  return local.find((item) => item.id === id) || null;
}

/**
 * Validates metadata + uploads photograph + inserts independent DB row.
 * Cleans up uploaded Storage object automatically if DB insertion fails.
 */
export async function createGalleryItem(input, file, { onProgress } = {}) {
  const errors = validateGalleryMetadata(input);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0]);
  }
  if (!file) {
    throw new Error("Photograph upload file is required.");
  }

  const eventId = isUuid(input.eventId) ? input.eventId : null;

  if (!isSupabaseConfigured()) {
    const upload = await uploadGalleryImage(file, { eventId, onProgress });
    const list = await readLocalGallery();
    const now = new Date().toISOString();
    const record = {
      id: generateUuid(),
      eventId,
      title: String(input.title).trim(),
      description: String(input.description || "").trim(),
      category: String(input.category).trim(),
      imagePath: upload.imagePath,
      imageUrl: upload.imageUrl,
      thumbnailPath: upload.thumbnailPath,
      thumbnailUrl: upload.thumbnailUrl,
      originalFilename: upload.originalFilename,
      mimeType: upload.mimeType,
      fileSize: upload.fileSize,
      eventDate: input.eventDate || "",
      location: String(input.location || "").trim(),
      eventRole: String(input.eventRole || "").trim(),
      caption: String(input.caption || "").trim(),
      displayOrder: Number(input.displayOrder ?? 0) || 0,
      isFeatured: Boolean(input.isFeatured),
      isPublished: Boolean(input.isPublished),
      createdAt: now,
      updatedAt: now
    };
    await writeLocalGallery([record, ...list]);
    return record;
  }

  const session = await requireAdminAuthorization();
  const supabase = getSupabaseClient();
  const uploaded = await uploadGalleryImage(file, { eventId, onProgress });

  const payload = {
    event_id: eventId,
    title: String(input.title).trim(),
    description: String(input.description || "").trim(),
    category: String(input.category).trim(),
    image_path: uploaded.imagePath,
    image_url: uploaded.imageUrl,
    thumbnail_path: uploaded.thumbnailPath,
    thumbnail_url: uploaded.thumbnailUrl,
    original_filename: uploaded.originalFilename,
    mime_type: uploaded.mimeType,
    file_size: uploaded.fileSize,
    event_date: input.eventDate ? String(input.eventDate).trim() : null,
    location: String(input.location || "").trim(),
    event_role: String(input.eventRole || "").trim(),
    caption: String(input.caption || "").trim(),
    display_order: Number(input.displayOrder ?? 0) || 0,
    is_featured: Boolean(input.isFeatured),
    is_published: Boolean(input.isPublished),
    created_by: session?.userId || null
  };

  const { data, error } = await supabase.from("gallery_items").insert(payload).select().single();
  if (error) {
    // Cleanup orphaned storage objects immediately when DB insert fails
    await deleteGalleryStorageObject([uploaded.imagePath, uploaded.thumbnailPath]);
    throw new Error(error.message || "Failed to save gallery metadata to Supabase.");
  }

  return mapDbToGalleryItem(data);
}

/**
 * Batch uploads multiple photographs as independent database records,
 * optionally grouped under a single shared eventId UUID.
 */
export async function createMultipleGalleryItems(entries = [], { sharedEventId = null, onItemProgress } = {}) {
  const effectiveEventId =
    sharedEventId && isUuid(sharedEventId)
      ? sharedEventId
      : entries.length > 1
      ? generateUuid()
      : null;

  const succeeded = [];
  const failed = [];

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    try {
      onItemProgress?.({ index: i, total: entries.length, filename: entry.file?.name || "", status: "uploading" });
      const created = await createGalleryItem(
        {
          ...entry.metadata,
          eventId: entry.metadata?.eventId || effectiveEventId,
          displayOrder: entry.metadata?.displayOrder ?? i + 1
        },
        entry.file
      );
      succeeded.push(created);
      onItemProgress?.({ index: i, total: entries.length, filename: entry.file?.name || "", status: "done" });
    } catch (err) {
      failed.push({
        id: entry.id || `queue-${i}`,
        filename: entry.file?.name || "Unknown",
        entry,
        reason: err.message || "Upload failed."
      });
      onItemProgress?.({
        index: i,
        total: entries.length,
        filename: entry.file?.name || "",
        status: "failed",
        error: err.message
      });
    }
  }

  return { sharedEventId: effectiveEventId, succeeded, failed };
}

/**
 * Updates metadata fields on a single gallery record without altering unrelated photographs.
 */
export async function updateGalleryItem(id, updates) {
  if (!id) throw new Error("Target gallery item ID is required.");
  const errors = validateGalleryMetadata(updates);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0]);
  }

  if (!isSupabaseConfigured()) {
    const list = await readLocalGallery();
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) throw new Error("Gallery record not found.");
    const updated = {
      ...list[idx],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    const next = [...list];
    next[idx] = updated;
    await writeLocalGallery(next);
    return updated;
  }

  await requireAdminAuthorization();
  const supabase = getSupabaseClient();
  const payload = {
    event_id: isUuid(updates.eventId) ? updates.eventId : null,
    title: String(updates.title).trim(),
    description: String(updates.description || "").trim(),
    category: String(updates.category).trim(),
    event_date: updates.eventDate ? String(updates.eventDate).trim() : null,
    location: String(updates.location || "").trim(),
    event_role: String(updates.eventRole || "").trim(),
    caption: String(updates.caption || "").trim(),
    display_order: Number(updates.displayOrder ?? 0) || 0,
    is_featured: Boolean(updates.isFeatured),
    is_published: Boolean(updates.isPublished)
  };

  const { data, error } = await supabase
    .from("gallery_items")
    .update(payload)
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(error.message || "Failed to update gallery photograph.");
  return mapDbToGalleryItem(data);
}

/**
 * Replaces the photograph binary safely: uploads & verifies new object first, updates DB row,
 * cleans up newly uploaded orphan on DB error, or removes superseded object only after DB update succeeds.
 */
export async function replaceGalleryImage(id, newFile, metadataUpdates = null, { onProgress } = {}) {
  if (!id) throw new Error("Target gallery item ID is required.");
  if (!newFile) throw new Error("Replacement image file is required.");

  const existing = await fetchGalleryItemById(id);
  if (!existing) throw new Error("Selected gallery record does not exist.");

  if (!isSupabaseConfigured()) {
    const upload = await uploadGalleryImage(newFile, { eventId: existing.eventId, onProgress });
    const list = await readLocalGallery();
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) {
      await deleteGalleryStorageObject([upload.imagePath]);
      throw new Error("Gallery record disappeared during update.");
    }
    const merged = {
      ...list[idx],
      ...(metadataUpdates || {}),
      imagePath: upload.imagePath,
      imageUrl: upload.imageUrl,
      thumbnailPath: upload.thumbnailPath,
      thumbnailUrl: upload.thumbnailUrl,
      originalFilename: upload.originalFilename,
      mimeType: upload.mimeType,
      fileSize: upload.fileSize,
      updatedAt: new Date().toISOString()
    };
    const next = [...list];
    next[idx] = merged;
    await writeLocalGallery(next);
    if (existing.imagePath && existing.imagePath !== upload.imagePath) {
      await deleteGalleryStorageObject([existing.imagePath]);
    }
    return merged;
  }

  await requireAdminAuthorization();
  const supabase = getSupabaseClient();
  const uploaded = await uploadGalleryImage(newFile, { eventId: existing.eventId, onProgress });

  const payload = {
    image_path: uploaded.imagePath,
    image_url: uploaded.imageUrl,
    thumbnail_path: uploaded.thumbnailPath,
    thumbnail_url: uploaded.thumbnailUrl,
    original_filename: uploaded.originalFilename,
    mime_type: uploaded.mimeType,
    file_size: uploaded.fileSize
  };

  if (metadataUpdates) {
    const errors = validateGalleryMetadata(metadataUpdates);
    if (Object.keys(errors).length > 0) {
      await deleteGalleryStorageObject([uploaded.imagePath, uploaded.thumbnailPath]);
      throw new Error(Object.values(errors)[0]);
    }
    Object.assign(payload, {
      title: String(metadataUpdates.title).trim(),
      description: String(metadataUpdates.description || "").trim(),
      category: String(metadataUpdates.category).trim(),
      event_date: metadataUpdates.eventDate ? String(metadataUpdates.eventDate).trim() : null,
      location: String(metadataUpdates.location || "").trim(),
      event_role: String(metadataUpdates.eventRole || "").trim(),
      caption: String(metadataUpdates.caption || "").trim(),
      display_order: Number(metadataUpdates.displayOrder ?? 0) || 0,
      is_featured: Boolean(metadataUpdates.isFeatured),
      is_published: Boolean(metadataUpdates.isPublished),
      event_id: isUuid(metadataUpdates.eventId) ? metadataUpdates.eventId : existing.eventId
    });
  }

  const { data, error } = await supabase
    .from("gallery_items")
    .update(payload)
    .eq("id", id)
    .select()
    .single();

  if (error || !data) {
    // Preserve old image & remove newly uploaded orphan
    await deleteGalleryStorageObject([uploaded.imagePath, uploaded.thumbnailPath]);
    throw new Error(error?.message || "Failed to update photograph record; original image preserved.");
  }

  const pathsToRemove = [];
  if (existing.imagePath && existing.imagePath !== uploaded.imagePath) {
    const used = await isGalleryPathReferencedElsewhere(supabase, "image_path", existing.imagePath, id);
    if (!used) pathsToRemove.push(existing.imagePath);
  }
  if (existing.thumbnailPath && existing.thumbnailPath !== uploaded.thumbnailPath) {
    const usedThumb = await isGalleryPathReferencedElsewhere(supabase, "thumbnail_path", existing.thumbnailPath, id);
    if (!usedThumb) pathsToRemove.push(existing.thumbnailPath);
  }
  if (pathsToRemove.length > 0) {
    await deleteGalleryStorageObject(pathsToRemove);
  }

  return mapDbToGalleryItem(data);
}

export async function publishGalleryItem(id) {
  const existing = await fetchGalleryItemById(id);
  if (!existing) throw new Error("Gallery item not found.");
  return updateGalleryItem(id, { ...existing, isPublished: true });
}

export async function unpublishGalleryItem(id) {
  const existing = await fetchGalleryItemById(id);
  if (!existing) throw new Error("Gallery item not found.");
  return updateGalleryItem(id, { ...existing, isPublished: false });
}

/**
 * Deletes a single selected gallery item and removes unreferenced Storage objects ONLY after DB deletion succeeds.
 */
export async function deleteGalleryItem(id) {
  if (!id) throw new Error("Gallery item ID is required for deletion.");

  if (!isSupabaseConfigured()) {
    const list = await readLocalGallery();
    const target = list.find((item) => item.id === id);
    if (!target) throw new Error("Selected gallery photograph was not found.");
    await writeLocalGallery(list.filter((item) => item.id !== id));
    const stillUsed = list.some((item) => item.id !== id && item.imagePath === target.imagePath);
    if (target.imagePath && !stillUsed) {
      await deleteGalleryStorageObject([target.imagePath]);
    }
    return { deleted: true, storageWarning: "" };
  }

  await requireAdminAuthorization();
  const supabase = getSupabaseClient();

  const { data: targetRow, error: lookupErr } = await supabase
    .from("gallery_items")
    .select("id, image_path, thumbnail_path")
    .eq("id", id)
    .maybeSingle();

  if (lookupErr) throw new Error(lookupErr.message || "Unable to verify gallery record before deletion.");
  if (!targetRow) throw new Error("Selected gallery photograph was not found.");

  const imgReferenced = targetRow.image_path
    ? await isGalleryPathReferencedElsewhere(supabase, "image_path", targetRow.image_path, targetRow.id)
    : false;
  const thumbReferenced = targetRow.thumbnail_path
    ? await isGalleryPathReferencedElsewhere(supabase, "thumbnail_path", targetRow.thumbnail_path, targetRow.id)
    : false;

  const { error: deleteErr } = await supabase.from("gallery_items").delete().eq("id", targetRow.id);
  if (deleteErr) throw new Error(deleteErr.message || "Failed to delete gallery record.");

  const toDelete = [];
  if (targetRow.image_path && !imgReferenced) toDelete.push(targetRow.image_path);
  if (targetRow.thumbnail_path && targetRow.thumbnail_path !== targetRow.image_path && !thumbReferenced) {
    toDelete.push(targetRow.thumbnail_path);
  }

  const storageRes = await deleteGalleryStorageObject(toDelete);
  return {
    deleted: true,
    storageWarning: storageRes.failedError
      ? `Record deleted, but Storage cleanup failed (${storageRes.failedError}).`
      : ""
  };
}
