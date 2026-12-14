import { STORE_NAMES } from "../../database/schema";
import { getAllRecords, putRecord, deleteRecord } from "../../database/db";
import { ensureDatabaseSeeded, SEED_RESUMES } from "../../database/seed";
import { getSupabaseClient, isSupabaseConfigured } from "./cmsClient";
import { fetchAllSupabaseRows, mergeCloudAndLocal, normalizeKeyPart } from "./mergeUtils";
import { CMS_BUCKETS, uploadCmsFile, deleteCmsStorageObject } from "./storageService";

function mapDbToResume(row) {
  return {
    id: row.id,
    title: row.title,
    fileName: row.file_name,
    filePath: row.file_url,
    fileUrl: row.file_url,
    storagePath: row.storage_path || "",
    fileType: row.file_type || "application/pdf",
    fileSize: row.file_size || 0,
    version: row.version || "v1.0",
    isActive: Boolean(row.is_active),
    uploadedAt: row.uploaded_at
  };
}

export async function fetchResumes() {
  await ensureDatabaseSeeded();
  const localRaw = await getAllRecords(STORE_NAMES.RESUME_VERSIONS);
  const localList = (localRaw && localRaw.length > 0 ? localRaw : SEED_RESUMES).map((r) => ({
    ...r,
    source: "local"
  }));

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      const cloudRaw = await fetchAllSupabaseRows((from, to) =>
        supabase
          .from("resume_versions")
          .select("*")
          .order("uploaded_at", { ascending: false })
          .range(from, to)
      );

      const cloudMapped = cloudRaw.map((r) => ({ ...mapDbToResume(r), source: "cloud" }));
      const cloudHasActive = cloudMapped.some((r) => r.isActive);
      const localAdjusted = cloudHasActive ? localList.map((r) => ({ ...r, isActive: false })) : localList;

      return mergeCloudAndLocal({
        cloudRows: cloudMapped,
        localRows: localAdjusted,
        getKey: (r) => `${normalizeKeyPart(r.version)}::${normalizeKeyPart(r.fileName)}`,
        sortCompare: (a, b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0)
      });
    } catch (err) {
      console.warn("[CMS] Resumes fetch failed, using IndexedDB fallback:", err.message);
    }
  }

  return [...localList].sort((a, b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0));
}

export async function getActiveResume() {
  const list = await fetchResumes();
  return list.find((r) => r.isActive) || list[0] || SEED_RESUMES[0];
}

export async function uploadNewResumeVersion({ file, title, version, setActive = true }, onProgress) {
  if (!file) throw new Error("Select a PDF or DOCX resume file to upload.");

  const upload = await uploadCmsFile(
    CMS_BUCKETS.RESUMES,
    file,
    {
      maxBytes: 15 * 1024 * 1024,
      allowedTypes: [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/msword",
        ".pdf",
        ".docx",
        ".doc"
      ]
    },
    onProgress
  );

  const cleanTitle = String(title || "Manu Anandan G — Resume").trim();
  const cleanVersion = String(version || `v${new Date().toISOString().slice(0, 10)}`).trim();

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (setActive) {
      await supabase.from("resume_versions").update({ is_active: false }).eq("is_active", true);
    }

    const { data, error } = await supabase
      .from("resume_versions")
      .insert({
        title: cleanTitle,
        file_name: upload.fileName,
        file_url: upload.fileUrl,
        storage_path: upload.storagePath,
        file_type: upload.fileType,
        file_size: upload.fileSize,
        version: cleanVersion,
        is_active: Boolean(setActive)
      })
      .select()
      .single();

    if (error) throw new Error(error.message || "Failed to save resume version.");
    return mapDbToResume(data);
  }

  await ensureDatabaseSeeded();
  const existing = await getAllRecords(STORE_NAMES.RESUME_VERSIONS);
  if (setActive) {
    await Promise.all(
      existing
        .filter((item) => item.isActive)
        .map((item) => putRecord(STORE_NAMES.RESUME_VERSIONS, { ...item, isActive: false }))
    );
  }

  const record = {
    id: `resume-${Date.now()}`,
    title: cleanTitle,
    fileName: upload.fileName,
    filePath: upload.fileUrl || upload.fileName,
    fileUrl: upload.fileUrl || "",
    fileId: upload.fileId || "",
    storagePath: "",
    fileType: upload.fileType,
    fileSize: upload.fileSize,
    version: cleanVersion,
    isActive: Boolean(setActive),
    uploadedAt: new Date().toISOString()
  };

  await putRecord(STORE_NAMES.RESUME_VERSIONS, record);
  return record;
}

export async function setActiveResume(id) {
  if (!id) throw new Error("Resume version ID is required.");

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const { error: resetErr } = await supabase
      .from("resume_versions")
      .update({ is_active: false })
      .eq("is_active", true);
    if (resetErr) throw new Error(resetErr.message);

    const { data, error } = await supabase
      .from("resume_versions")
      .update({ is_active: true })
      .eq("id", id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return mapDbToResume(data);
  }

  await ensureDatabaseSeeded();
  const list = await getAllRecords(STORE_NAMES.RESUME_VERSIONS);
  let activated = null;
  for (const item of list) {
    const next = { ...item, isActive: item.id === id };
    await putRecord(STORE_NAMES.RESUME_VERSIONS, next);
    if (next.isActive) activated = next;
  }
  return activated;
}

export async function deleteResumeVersion(resume) {
  if (!resume?.id) return;
  if (resume.isActive) {
    throw new Error("Cannot delete the currently active resume. Activate another version first.");
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from("resume_versions").delete().eq("id", resume.id);
    if (error) throw new Error(error.message || "Failed to delete resume version.");
    await deleteCmsStorageObject(CMS_BUCKETS.RESUMES, resume.storagePath, null);
    return;
  }

  await ensureDatabaseSeeded();
  await deleteRecord(STORE_NAMES.RESUME_VERSIONS, resume.id);
  if (resume.fileId) {
    await deleteCmsStorageObject(CMS_BUCKETS.RESUMES, null, resume.fileId);
  }
}
