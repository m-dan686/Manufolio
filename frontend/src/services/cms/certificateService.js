import { getSupabaseClient, isSupabaseConfigured } from "./cmsClient";
import { requireAdminAuthorization } from "./authService";
import { CMS_BUCKETS, deleteCmsStorageObject } from "./storageService";
import { fetchAllSupabaseRows, isUuid, mergeCloudAndLocal, normalizeKeyPart } from "./mergeUtils";
import {
  getCertificates as getLocalCertificates,
  saveCertificate as saveLocalCertificate,
  removeCertificate as removeLocalCertificate
} from "../contentService";
import { certificatesData as fallbackCertificates } from "../../data/certificatesData";
import { validateCertificate } from "../../utils/validation";

function getCleanExt(url) {
  return String(url || "")
    .trim()
    .split("?")[0]
    .split("#")[0]
    .toLowerCase();
}

function mapDbToCertificate(row) {
  const cleanUrl = getCleanExt(row.file_url);
  const isPdf = (row.file_type || "").toLowerCase().includes("pdf") || cleanUrl.endsWith(".pdf");
  const primaryImage = row.thumbnail_url || (!isPdf ? row.file_url : "");
  return {
    id: row.id,
    source: "cloud",
    title: row.title,
    issuer: row.issuing_organization || "",
    issuingOrganization: row.issuing_organization || "",
    date: row.issue_date || "",
    issueDate: row.issue_date || "",
    category: row.category || "General",
    description: row.description || "",
    credentialUrl: row.credential_url || "",
    fileUrl: row.file_url || "",
    fileType: row.file_type || (isPdf ? "application/pdf" : "image/webp"),
    storagePath: row.storage_path || "",
    thumbnailUrl: row.thumbnail_url || "",
    thumbnailStoragePath: row.thumbnail_storage_path || "",
    image: primaryImage,
    pdf: row.file_url || "",
    displayOrder: row.display_order ?? 0,
    isPublished: row.is_published !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function normalizeLocalCertificate(c, idx) {
  return {
    ...c,
    source: "local",
    issuingOrganization: c.issuingOrganization || c.issuer || "",
    issuer: c.issuer || c.issuingOrganization || "",
    issueDate: c.issueDate || c.date || "",
    date: c.date || c.issueDate || "",
    displayOrder: c.displayOrder ?? (Number.isFinite(Number(c.id)) ? Number(c.id) : idx + 1),
    isPublished: c.isPublished !== false
  };
}

function getCertificateDedupeKey(cert) {
  const title = normalizeKeyPart(cert.title);
  const org = normalizeKeyPart(cert.issuingOrganization || cert.issuer);
  return title ? `${title}::${org}` : "";
}

function sortCertificates(a, b) {
  const orderDiff = (a.displayOrder ?? 999) - (b.displayOrder ?? 999);
  if (orderDiff !== 0) return orderDiff;
  return String(a.title || "").localeCompare(String(b.title || ""));
}

async function isStoragePathReferencedElsewhere(supabase, column, storagePath, excludeId) {
  if (!storagePath) return true;
  const { count, error } = await supabase
    .from("certificates")
    .select("id", { count: "exact", head: true })
    .eq(column, storagePath)
    .neq("id", excludeId);
  if (error) return true;
  return (count || 0) > 0;
}

/**
 * Retrieves all certificates cleanly by merging live Supabase rows with any un-migrated IndexedDB certificates.
 * Preserves existing records on cloud failures and paginates large Supabase result sets.
 */
export async function fetchCertificates({ publishedOnly = false } = {}) {
  let localList = [];
  try {
    localList = await getLocalCertificates();
  } catch (err) {
    console.warn("[CMS] Local IndexedDB certificate read failed, using static defaults:", err.message);
    localList = fallbackCertificates;
  }

  const normalizedLocal = (localList && localList.length > 0 ? localList : fallbackCertificates).map(
    normalizeLocalCertificate
  );

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      const cloudRaw = await fetchAllSupabaseRows((from, to) =>
        supabase
          .from("certificates")
          .select("*")
          .order("display_order", { ascending: true })
          .order("created_at", { ascending: true })
          .range(from, to)
      );

      const cloudMapped = cloudRaw.map(mapDbToCertificate);
      const merged = mergeCloudAndLocal({
        cloudRows: cloudMapped,
        localRows: normalizedLocal,
        getKey: getCertificateDedupeKey,
        sortCompare: sortCertificates
      });

      return publishedOnly ? merged.filter((c) => c.isPublished !== false) : merged;
    } catch (err) {
      console.warn("[CMS] Supabase certificates fetch failed; preserving local IndexedDB records:", err.message);
    }
  }

  const sortedLocal = [...normalizedLocal].sort(sortCertificates);
  return publishedOnly ? sortedLocal.filter((c) => c.isPublished !== false) : sortedLocal;
}

/**
 * Inserts one new certificate or updates one existing certificate without affecting any other records.
 */
export async function upsertCertificate(certInput) {
  const errors = validateCertificate(certInput);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0]);
  }

  if (isSupabaseConfigured()) {
    await requireAdminAuthorization();
    const supabase = getSupabaseClient();
    const cleanFileUrl = String(certInput.fileUrl || certInput.pdf || certInput.image || "").trim();
    const inferredPdf = getCleanExt(cleanFileUrl).endsWith(".pdf");

    const payload = {
      title: String(certInput.title).trim(),
      issuing_organization: String(certInput.issuingOrganization || certInput.issuer || "").trim(),
      issue_date: String(certInput.issueDate || certInput.date || "").trim(),
      category: String(certInput.category || "General").trim(),
      description: String(certInput.description || "").trim(),
      credential_url: String(certInput.credentialUrl || "").trim(),
      file_url: cleanFileUrl,
      file_type: String(certInput.fileType || (inferredPdf ? "application/pdf" : "image/webp")).trim(),
      storage_path: String(certInput.storagePath || "").trim(),
      thumbnail_url: String(certInput.thumbnailUrl || certInput.image || "").trim(),
      thumbnail_storage_path: String(certInput.thumbnailStoragePath || "").trim(),
      display_order: Number(certInput.displayOrder ?? 0) || 0,
      is_published: certInput.isPublished !== false
    };

    if (isUuid(certInput.id)) {
      const { data: existingRow, error: lookupErr } = await supabase
        .from("certificates")
        .select("id, storage_path, thumbnail_storage_path")
        .eq("id", certInput.id)
        .maybeSingle();

      if (lookupErr) throw new Error(lookupErr.message);
      if (!existingRow) throw new Error("Target certificate record no longer exists in Supabase.");

      const { data, error } = await supabase
        .from("certificates")
        .update(payload)
        .eq("id", certInput.id)
        .select()
        .single();
      if (error) throw new Error(error.message);

      // Remove only superseded storage objects when replaced on this single record
      if (existingRow.storage_path && existingRow.storage_path !== payload.storage_path) {
        const stillUsed = await isStoragePathReferencedElsewhere(
          supabase,
          "storage_path",
          existingRow.storage_path,
          certInput.id
        );
        if (!stillUsed) {
          await deleteCmsStorageObject(CMS_BUCKETS.CERTIFICATES, existingRow.storage_path, null);
        }
      }

      if (
        existingRow.thumbnail_storage_path &&
        existingRow.thumbnail_storage_path !== payload.thumbnail_storage_path &&
        existingRow.thumbnail_storage_path !== payload.storage_path
      ) {
        const thumbUsed = await isStoragePathReferencedElsewhere(
          supabase,
          "thumbnail_storage_path",
          existingRow.thumbnail_storage_path,
          certInput.id
        );
        if (!thumbUsed) {
          await deleteCmsStorageObject(CMS_BUCKETS.CERTIFICATES, existingRow.thumbnail_storage_path, null);
        }
      }

      return mapDbToCertificate(data);
    }

    // Editing an un-migrated local IndexedDB certificate: update matching cloud record if migrated, else update local store cleanly
    if (certInput.id !== null && certInput.id !== undefined) {
      await saveLocalCertificate({
        ...certInput,
        issuer: payload.issuing_organization,
        date: payload.issue_date,
        displayOrder: payload.display_order,
        isPublished: payload.is_published
      });

      const targetKey = getCertificateDedupeKey(certInput);
      const { data: allCloud } = await supabase.from("certificates").select("id, title, issuing_organization");
      const cloudMatch = (allCloud || []).find((row) => getCertificateDedupeKey(row) === targetKey);
      if (cloudMatch) {
        const { data, error } = await supabase
          .from("certificates")
          .update(payload)
          .eq("id", cloudMatch.id)
          .select()
          .single();
        if (error) throw new Error(error.message);
        return mapDbToCertificate(data);
      }

      return normalizeLocalCertificate(certInput, payload.display_order);
    }

    // Brand-new upload: INSERT single record (never overwrites or clears collection)
    const { data, error } = await supabase
      .from("certificates")
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return mapDbToCertificate(data);
  }

  return saveLocalCertificate({
    ...certInput,
    issuer: certInput.issuingOrganization || certInput.issuer || "",
    date: certInput.issueDate || certInput.date || "",
    displayOrder: Number(certInput.displayOrder ?? 0) || 0,
    isPublished: certInput.isPublished !== false
  });
}

/**
 * Safely removes ONLY the selected certificate and any storage objects not referenced elsewhere.
 */
export async function removeCertificateRecord(cert) {
  if (!cert?.id) {
    throw new Error("Target certificate ID is required before deletion.");
  }

  if (isSupabaseConfigured() && isUuid(cert.id)) {
    await requireAdminAuthorization();
    const supabase = getSupabaseClient();

    const { data: targetRow, error: lookupErr } = await supabase
      .from("certificates")
      .select("id, storage_path, thumbnail_storage_path")
      .eq("id", cert.id)
      .maybeSingle();

    if (lookupErr) throw new Error(lookupErr.message || "Failed to verify target certificate before delete.");
    if (!targetRow) throw new Error("Selected certificate record was not found.");

    const primaryRefUsed = targetRow.storage_path
      ? await isStoragePathReferencedElsewhere(supabase, "storage_path", targetRow.storage_path, targetRow.id)
      : true;
    const thumbRefUsed = targetRow.thumbnail_storage_path
      ? await isStoragePathReferencedElsewhere(
          supabase,
          "thumbnail_storage_path",
          targetRow.thumbnail_storage_path,
          targetRow.id
        )
      : true;

    const { error } = await supabase.from("certificates").delete().eq("id", targetRow.id);
    if (error) throw new Error(error.message || "Failed to delete certificate record.");

    if (targetRow.storage_path && !primaryRefUsed) {
      await deleteCmsStorageObject(CMS_BUCKETS.CERTIFICATES, targetRow.storage_path, null);
    }
    if (
      targetRow.thumbnail_storage_path &&
      targetRow.thumbnail_storage_path !== targetRow.storage_path &&
      !thumbRefUsed
    ) {
      await deleteCmsStorageObject(CMS_BUCKETS.CERTIFICATES, targetRow.thumbnail_storage_path, null);
    }
    return;
  }

  await removeLocalCertificate(cert.id);
  await deleteCmsStorageObject(CMS_BUCKETS.CERTIFICATES, null, cert.pdfFileId);
  if (cert.imageFileId && cert.imageFileId !== cert.pdfFileId) {
    await deleteCmsStorageObject(CMS_BUCKETS.CERTIFICATES, null, cert.imageFileId);
  }
}
