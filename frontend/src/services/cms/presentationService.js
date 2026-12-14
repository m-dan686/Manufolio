import { STORE_NAMES } from "../../database/schema";
import { getAllRecords, putRecord, deleteRecord } from "../../database/db";
import { ensureDatabaseSeeded } from "../../database/seed";
import { getSupabaseClient, isSupabaseConfigured } from "./cmsClient";
import { CMS_BUCKETS, deleteCmsStorageObject } from "./storageService";

function mapDbToPresentation(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description || "",
    fileName: row.file_name || "",
    fileUrl: row.file_url || "",
    storagePath: row.storage_path || "",
    fileType: row.file_type || "application/pdf",
    fileSize: row.file_size || 0,
    thumbnailUrl: row.thumbnail_url || "",
    thumbnailStoragePath: row.thumbnail_storage_path || "",
    relatedProjectId: row.related_project_id || "",
    uploadedAt: row.uploaded_at || row.created_at,
    displayOrder: row.display_order ?? 0,
    isPublished: row.is_published !== false
  };
}

export async function fetchPresentations({ publishedOnly = false } = {}) {
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      let query = supabase
        .from("presentations")
        .select("*")
        .order("display_order", { ascending: true })
        .order("created_at", { ascending: false });

      if (publishedOnly) query = query.eq("is_published", true);

      const { data, error } = await query;
      if (error) throw error;
      return (data || []).map(mapDbToPresentation);
    } catch (err) {
      console.warn("[CMS] Presentations fetch failed, falling back to IndexedDB:", err.message);
    }
  }

  await ensureDatabaseSeeded();
  const list = await getAllRecords(STORE_NAMES.PRESENTATIONS);
  const sorted = (list || [])
    .map((p, idx) => ({ ...p, displayOrder: p.displayOrder ?? idx + 1, isPublished: p.isPublished !== false }))
    .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));

  return publishedOnly ? sorted.filter((p) => p.isPublished !== false) : sorted;
}

export async function savePresentationRecord(input) {
  if (!String(input?.title || "").trim()) {
    throw new Error("Presentation title is required.");
  }
  if (!String(input?.fileUrl || "").trim() && !String(input?.fileId || "").trim()) {
    throw new Error("Upload a PPT, PPTX, or PDF presentation file.");
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const payload = {
      title: String(input.title).trim(),
      description: String(input.description || "").trim(),
      file_name: String(input.fileName || "").trim(),
      file_url: String(input.fileUrl || "").trim(),
      storage_path: String(input.storagePath || "").trim(),
      file_type: String(input.fileType || "application/pdf").trim(),
      file_size: Number(input.fileSize || 0) || 0,
      thumbnail_url: String(input.thumbnailUrl || "").trim(),
      thumbnail_storage_path: String(input.thumbnailStoragePath || "").trim(),
      related_project_id: input.relatedProjectId || null,
      display_order: Number(input.displayOrder ?? 0) || 0,
      is_published: input.isPublished !== false
    };

    const isUuid = typeof input.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(input.id);
    if (isUuid) {
      const { data, error } = await supabase
        .from("presentations")
        .update(payload)
        .eq("id", input.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return mapDbToPresentation(data);
    }

    const { data, error } = await supabase
      .from("presentations")
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return mapDbToPresentation(data);
  }

  await ensureDatabaseSeeded();
  const existing = await getAllRecords(STORE_NAMES.PRESENTATIONS);
  const record = {
    id: input.id || `ppt-${Date.now()}`,
    title: String(input.title).trim(),
    description: String(input.description || "").trim(),
    fileName: String(input.fileName || "").trim(),
    fileUrl: String(input.fileUrl || "").trim(),
    fileId: String(input.fileId || "").trim(),
    storagePath: "",
    fileType: String(input.fileType || "application/pdf").trim(),
    fileSize: Number(input.fileSize || 0) || 0,
    thumbnailUrl: String(input.thumbnailUrl || "").trim(),
    thumbnailFileId: String(input.thumbnailFileId || "").trim(),
    relatedProjectId: String(input.relatedProjectId || "").trim(),
    uploadedAt: input.uploadedAt || new Date().toISOString(),
    displayOrder: Number(input.displayOrder ?? existing.length + 1) || existing.length + 1,
    isPublished: input.isPublished !== false
  };
  await putRecord(STORE_NAMES.PRESENTATIONS, record);
  return record;
}

export async function deletePresentationRecord(pres) {
  if (!pres?.id) return;

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from("presentations").delete().eq("id", pres.id);
    if (error) throw new Error(error.message || "Failed to delete presentation.");
    await deleteCmsStorageObject(CMS_BUCKETS.PRESENTATIONS, pres.storagePath, null);
    if (pres.thumbnailStoragePath) {
      await deleteCmsStorageObject(CMS_BUCKETS.PRESENTATIONS, pres.thumbnailStoragePath, null);
    }
    return;
  }

  await ensureDatabaseSeeded();
  await deleteRecord(STORE_NAMES.PRESENTATIONS, pres.id);
  await deleteCmsStorageObject(CMS_BUCKETS.PRESENTATIONS, null, pres.fileId);
  if (pres.thumbnailFileId) {
    await deleteCmsStorageObject(CMS_BUCKETS.PRESENTATIONS, null, pres.thumbnailFileId);
  }
}
