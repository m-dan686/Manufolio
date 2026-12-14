import { getSupabaseClient, isSupabaseConfigured } from "./cmsClient";
import { requireAdminAuthorization } from "./authService";
import { storeUploadedFile, deleteStoredFile } from "../fileService";
import { validateUploadedFile } from "../../utils/validation";

export const CMS_BUCKETS = {
  CERTIFICATES: "portfolio-certificates",
  RESUMES: "portfolio-resumes",
  PROJECTS: "portfolio-projects",
  PRESENTATIONS: "portfolio-presentations"
};

function sanitizeFileName(name) {
  return String(name || "file")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-");
}

/**
 * Validates and uploads a file to Supabase Storage (if configured) or IndexedDB `files` store.
 */
export async function uploadCmsFile(bucket, file, options = {}, onProgress) {
  const check = validateUploadedFile(file, options);
  if (!check.valid) {
    throw new Error(check.error);
  }

  onProgress?.(20);

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    await requireAdminAuthorization();

    const storagePath = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${sanitizeFileName(file.name)}`;
    onProgress?.(55);

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, file, {
        cacheControl: "3600",
        contentType: file.type || undefined,
        upsert: false
      });

    if (uploadError) {
      throw new Error(uploadError.message || "Cloud storage upload failed.");
    }

    const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(storagePath);
    onProgress?.(100);

    return {
      storagePath,
      fileUrl: urlData?.publicUrl || "",
      fileId: "",
      fileName: file.name,
      fileType: file.type || file.name.split(".").pop()?.toLowerCase() || "application/octet-stream",
      fileSize: file.size
    };
  }

  const stored = await storeUploadedFile(file, options);
  onProgress?.(100);
  return {
    storagePath: "",
    fileUrl: "",
    fileId: stored.id,
    fileName: stored.name,
    fileType: stored.mimeType,
    fileSize: stored.size
  };
}

/**
 * Deletes an uploaded object from Supabase Storage or IndexedDB.
 * Services must invoke this ONLY after database deletion/unlink succeeds.
 */
export async function deleteCmsStorageObject(bucket, storagePath, fileId) {
  if (isSupabaseConfigured() && storagePath) {
    const supabase = getSupabaseClient();
    const { error } = await supabase.storage.from(bucket).remove([storagePath]);
    if (error) {
      console.warn(`[STORAGE] Failed to remove ${bucket}/${storagePath}:`, error.message);
    }
    return;
  }

  if (fileId) {
    await deleteStoredFile(fileId);
  }
}
