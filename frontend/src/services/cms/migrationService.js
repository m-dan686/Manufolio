import { STORE_NAMES } from "../../database/schema";
import { getAllRecords } from "../../database/db";
import { ensureDatabaseSeeded, SETTINGS_KEYS } from "../../database/seed";
import { getStoredFile } from "../fileService";
import { getSupabaseClient, isSupabaseConfigured } from "./cmsClient";
import { requireAdminAuthorization } from "./authService";
import { CMS_BUCKETS } from "./storageService";
import { normalizeTechList, resolveAssetUrl } from "../../utils/formatting";

function normalizeTextKey(val) {
  return String(val || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function sanitizeSegment(name) {
  return String(name || "asset")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function inferMimeType(fileName, fallback = "application/octet-stream") {
  const lower = String(fileName || "").toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".pptx")) {
    return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
  }
  if (lower.endsWith(".ppt")) return "application/vnd.ms-powerpoint";
  return fallback;
}

function dataUrlToBlob(dataUrl, fallbackMime = "application/octet-stream") {
  const raw = String(dataUrl || "");
  const commaIdx = raw.indexOf(",");
  if (commaIdx === -1) throw new Error("Stored IndexedDB file has invalid data URL.");
  const header = raw.slice(0, commaIdx);
  const body = raw.slice(commaIdx + 1);
  const mimeMatch = header.match(/data:([^;]+)/i);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const isBase64 = /;base64/i.test(header);
  const decoded = isBase64 ? atob(body) : decodeURIComponent(body);
  const bytes = new Uint8Array(decoded.length);
  for (let i = 0; i < decoded.length; i += 1) {
    bytes[i] = decoded.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function isRemoteHttpUrl(val) {
  return /^https?:\/\//i.test(String(val || "").trim());
}

function extractIdbFileId(val) {
  const s = String(val || "").trim();
  if (s.startsWith("idb-file:")) return s.slice("idb-file:".length);
  return "";
}

async function resolveAssetBlob({ rawPath, fileId, preferredName, expectedKind }) {
  const effectiveFileId = fileId || extractIdbFileId(rawPath);
  if (effectiveFileId) {
    const rec = await getStoredFile(effectiveFileId);
    if (!rec?.dataUrl) {
      throw new Error(`IndexedDB file record '${effectiveFileId}' is missing data.`);
    }
    const blob = dataUrlToBlob(rec.dataUrl, rec.mimeType);
    const fileName = rec.name || preferredName || `${effectiveFileId}`;
    return {
      blob,
      fileName,
      contentType: rec.mimeType || inferMimeType(fileName),
      size: blob.size || rec.size || 0
    };
  }

  const trimmed = String(rawPath || "").trim();
  if (!trimmed) return null;

  if (isRemoteHttpUrl(trimmed)) {
    return { externalUrl: trimmed };
  }

  const fetchUrl = resolveAssetUrl(trimmed);
  const response = await fetch(fetchUrl);
  if (!response.ok) {
    throw new Error(`Failed to load local asset '${trimmed}' (HTTP ${response.status}).`);
  }

  const headerType = (response.headers?.get?.("content-type") || "").toLowerCase();
  if (headerType.includes("text/html")) {
    throw new Error(`Asset '${trimmed}' returned HTML fallback instead of binary ${expectedKind || "file"} data.`);
  }

  const blob = await response.blob();
  if (!blob || blob.size === 0) {
    throw new Error(`Local asset '${trimmed}' is empty (0 bytes).`);
  }

  const rawFileName = trimmed.split("/").pop() || preferredName || "file";
  const contentType =
    blob.type && blob.type !== "application/octet-stream"
      ? blob.type
      : inferMimeType(rawFileName);

  return {
    blob,
    fileName: rawFileName,
    contentType,
    size: blob.size
  };
}

async function uploadAndVerifyStorageObject({
  supabase,
  bucket,
  storagePath,
  blob,
  contentType,
  maxRetries = 2
}) {
  let lastError = null;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, blob, {
        cacheControl: "3600",
        contentType,
        upsert: false
      });

    if (!uploadError) {
      lastError = null;
      break;
    }

    const msg = String(uploadError.message || "").toLowerCase();
    const status = Number(uploadError.statusCode || uploadError.status || 0);
    if (status === 409 || msg.includes("already exists") || msg.includes("duplicate")) {
      lastError = null;
      break;
    }

    lastError = uploadError;
    if (attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }

  if (lastError) {
    throw new Error(lastError.message || "Storage upload failed.");
  }

  // Verify object exists in bucket listing
  const lastSlash = storagePath.lastIndexOf("/");
  const folder = lastSlash >= 0 ? storagePath.slice(0, lastSlash) : "";
  const baseName = lastSlash >= 0 ? storagePath.slice(lastSlash + 1) : storagePath;
  const { data: listed, error: listErr } = await supabase.storage
    .from(bucket)
    .list(folder, { limit: 100, search: baseName });

  if (listErr) {
    throw new Error(`Upload verification failed: ${listErr.message}`);
  }

  const verifiedObj = (listed || []).find((item) => item.name === baseName);
  if (!verifiedObj) {
    throw new Error(`Uploaded file '${baseName}' could not be verified in bucket '${bucket}'.`);
  }

  const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  return {
    bucket,
    storagePath,
    publicUrl: urlData?.publicUrl || "",
    sizeBytes: blob.size,
    verified: true
  };
}

async function readLocalIndexedDbSnapshot() {
  await ensureDatabaseSeeded();
  const [
    projects,
    certificates,
    resumes,
    education,
    presentations,
    externalLinks,
    messages,
    settings,
    downloads,
    files
  ] = await Promise.all([
    getAllRecords(STORE_NAMES.PROJECTS),
    getAllRecords(STORE_NAMES.CERTIFICATES),
    getAllRecords(STORE_NAMES.RESUME_VERSIONS),
    getAllRecords(STORE_NAMES.EDUCATION),
    getAllRecords(STORE_NAMES.PRESENTATIONS),
    getAllRecords(STORE_NAMES.EXTERNAL_LINKS),
    getAllRecords(STORE_NAMES.MESSAGES),
    getAllRecords(STORE_NAMES.SETTINGS),
    getAllRecords(STORE_NAMES.DOWNLOADS),
    getAllRecords(STORE_NAMES.FILES)
  ]);

  return {
    projects: projects || [],
    certificates: certificates || [],
    resumes: resumes || [],
    education: education || [],
    presentations: presentations || [],
    externalLinks: externalLinks || [],
    messages: messages || [],
    settings: settings || [],
    downloads: downloads || [],
    files: files || []
  };
}

async function readCloudSnapshot(supabase) {
  const [
    projectsRes,
    certsRes,
    resumesRes,
    eduRes,
    presRes,
    linksRes,
    settingsRes,
    msgsRes
  ] = await Promise.all([
    supabase.from("projects").select("id, slug, title, github_url, image_url"),
    supabase.from("certificates").select("id, title, issuing_organization, file_url"),
    supabase.from("resume_versions").select("id, version, file_name, is_active"),
    supabase.from("education").select("id, institution, degree, academic_year"),
    supabase.from("presentations").select("id, title, file_name, related_project_id"),
    supabase.from("external_links").select("id, title, url, category"),
    supabase.from("portfolio_settings").select("key"),
    supabase.from("contact_messages").select("id, sender_email, received_at, external_message_id")
  ]);

  const errors = [
    projectsRes.error,
    certsRes.error,
    resumesRes.error,
    eduRes.error,
    presRes.error,
    linksRes.error,
    settingsRes.error,
    msgsRes.error
  ].filter(Boolean);

  if (errors.length > 0) {
    throw new Error(errors[0].message || "Unable to read cloud CMS tables.");
  }

  return {
    projects: projectsRes.data || [],
    certificates: certsRes.data || [],
    resumes: resumesRes.data || [],
    education: eduRes.data || [],
    presentations: presRes.data || [],
    externalLinks: linksRes.data || [],
    settings: settingsRes.data || [],
    messages: msgsRes.data || []
  };
}

function summarizeCounts(local, cloud) {
  return {
    local: {
      projects: local.projects.length,
      certificates: local.certificates.length,
      resume_versions: local.resumes.length,
      education: local.education.length,
      presentations: local.presentations.length,
      external_links: local.externalLinks.length,
      settings: local.settings.filter((s) => s.key !== SETTINGS_KEYS.INITIALIZED).length,
      messages: local.messages.length,
      downloads: local.downloads.length,
      files: local.files.length
    },
    cloud: {
      projects: cloud.projects.length,
      certificates: cloud.certificates.length,
      resume_versions: cloud.resumes.length,
      education: cloud.education.length,
      presentations: cloud.presentations.length,
      external_links: cloud.externalLinks.length,
      portfolio_settings: cloud.settings.length,
      contact_messages: cloud.messages.length
    }
  };
}

function buildDuplicateMatchers(cloud) {
  const projectSlugs = new Set(cloud.projects.map((p) => normalizeTextKey(p.slug)).filter(Boolean));
  const projectRepos = new Set(cloud.projects.map((p) => normalizeTextKey(p.github_url)).filter(Boolean));
  const projectTitles = new Set(cloud.projects.map((p) => normalizeTextKey(p.title)).filter(Boolean));

  const projectUuidBySlug = new Map();
  cloud.projects.forEach((p) => {
    if (p.slug) projectUuidBySlug.set(p.slug, p.id);
  });

  const certKeys = new Set(
    cloud.certificates.map((c) => `${normalizeTextKey(c.title)}::${normalizeTextKey(c.issuing_organization)}`)
  );
  const resumeKeys = new Set(
    cloud.resumes.map((r) => `${normalizeTextKey(r.version)}::${normalizeTextKey(r.file_name)}`)
  );
  const eduKeys = new Set(
    cloud.education.map(
      (e) => `${normalizeTextKey(e.institution)}::${normalizeTextKey(e.degree)}::${normalizeTextKey(e.academic_year)}`
    )
  );
  const presKeys = new Set(
    cloud.presentations.map((p) => `${normalizeTextKey(p.title)}::${normalizeTextKey(p.file_name)}`)
  );
  const linkKeys = new Set(
    cloud.externalLinks.map((l) => `${normalizeTextKey(l.url)}::${normalizeTextKey(l.category)}`)
  );
  const settingKeys = new Set(cloud.settings.map((s) => s.key));
  const msgExternalIds = new Set(cloud.messages.map((m) => m.external_message_id).filter(Boolean));
  const msgSignatures = new Set(
    cloud.messages.map((m) => `${normalizeTextKey(m.sender_email)}::${String(m.received_at || "").slice(0, 19)}`)
  );

  return {
    projectSlugs,
    projectRepos,
    projectTitles,
    projectUuidBySlug,
    certKeys,
    resumeKeys,
    eduKeys,
    presKeys,
    linkKeys,
    settingKeys,
    msgExternalIds,
    msgSignatures,
    hasActiveCloudResume: cloud.resumes.some((r) => Boolean(r.is_active))
  };
}

/**
 * Dry-run inspection comparing manufolioDB (all 10 stores) against Supabase PostgreSQL without mutating data.
 */
export async function inspectIndexedDbMigration() {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured. Add credentials to frontend/.env.local before running migration preview.");
  }

  await requireAdminAuthorization();
  const supabase = getSupabaseClient();
  const [local, cloud] = await Promise.all([
    readLocalIndexedDbSnapshot(),
    readCloudSnapshot(supabase)
  ]);

  const counts = summarizeCounts(local, cloud);
  const matchers = buildDuplicateMatchers(cloud);

  const preview = {
    projects: { total: local.projects.length, toMigrate: 0, duplicates: 0, assetsToUpload: 0 },
    certificates: { total: local.certificates.length, toMigrate: 0, duplicates: 0, assetsToUpload: 0 },
    resume_versions: { total: local.resumes.length, toMigrate: 0, duplicates: 0, assetsToUpload: 0 },
    education: { total: local.education.length, toMigrate: 0, duplicates: 0 },
    presentations: { total: local.presentations.length, toMigrate: 0, duplicates: 0, assetsToUpload: 0 },
    external_links: { total: local.externalLinks.length, toMigrate: 0, duplicates: 0 },
    portfolio_settings: { total: counts.local.settings, toMigrate: 0, duplicates: 0 },
    contact_messages: { total: local.messages.length, toMigrate: 0, duplicates: 0 }
  };

  local.projects.forEach((p) => {
    const slugKey = normalizeTextKey(p.slug || p.id);
    const repoKey = normalizeTextKey(p.githubUrl);
    const titleKey = normalizeTextKey(p.title);
    const isDup =
      (slugKey && matchers.projectSlugs.has(slugKey)) ||
      (repoKey && matchers.projectRepos.has(repoKey)) ||
      (titleKey && matchers.projectTitles.has(titleKey));
    if (isDup) preview.projects.duplicates += 1;
    else {
      preview.projects.toMigrate += 1;
      if (p.image || p.imageFileId) preview.projects.assetsToUpload += 1;
    }
  });

  local.certificates.forEach((c) => {
    const key = `${normalizeTextKey(c.title)}::${normalizeTextKey(c.issuingOrganization || c.issuer)}`;
    if (matchers.certKeys.has(key)) preview.certificates.duplicates += 1;
    else {
      preview.certificates.toMigrate += 1;
      if (c.pdf || c.fileUrl || c.pdfFileId || c.fileId) preview.certificates.assetsToUpload += 1;
      if (c.image || c.thumbnailUrl || c.imageFileId) preview.certificates.assetsToUpload += 1;
    }
  });

  local.resumes.forEach((r) => {
    const key = `${normalizeTextKey(r.version)}::${normalizeTextKey(r.fileName)}`;
    if (matchers.resumeKeys.has(key)) preview.resume_versions.duplicates += 1;
    else {
      preview.resume_versions.toMigrate += 1;
      if (r.fileUrl || r.filePath || r.fileId) preview.resume_versions.assetsToUpload += 1;
    }
  });

  local.education.forEach((e) => {
    const key = `${normalizeTextKey(e.institution)}::${normalizeTextKey(e.degree)}::${normalizeTextKey(e.academicYear || e.period)}`;
    if (matchers.eduKeys.has(key)) preview.education.duplicates += 1;
    else preview.education.toMigrate += 1;
  });

  local.presentations.forEach((pr) => {
    const key = `${normalizeTextKey(pr.title)}::${normalizeTextKey(pr.fileName)}`;
    if (matchers.presKeys.has(key)) preview.presentations.duplicates += 1;
    else {
      preview.presentations.toMigrate += 1;
      if (pr.fileUrl || pr.fileId) preview.presentations.assetsToUpload += 1;
      if (pr.thumbnailUrl || pr.thumbnailFileId) preview.presentations.assetsToUpload += 1;
    }
  });

  local.externalLinks.forEach((l) => {
    const key = `${normalizeTextKey(l.url)}::${normalizeTextKey(l.category)}`;
    if (matchers.linkKeys.has(key)) preview.external_links.duplicates += 1;
    else preview.external_links.toMigrate += 1;
  });

  local.settings
    .filter((s) => s.key === SETTINGS_KEYS.PORTFOLIO || s.key === SETTINGS_KEYS.ABOUT)
    .forEach((s) => {
      if (matchers.settingKeys.has(s.key)) preview.portfolio_settings.duplicates += 1;
      else preview.portfolio_settings.toMigrate += 1;
    });

  local.messages.forEach((m) => {
    const sig = `${normalizeTextKey(m.email)}::${String(m.createdAt || "").slice(0, 19)}`;
    const isDup =
      (m.externalMessageId && matchers.msgExternalIds.has(m.externalMessageId)) ||
      matchers.msgSignatures.has(sig);
    if (isDup) preview.contact_messages.duplicates += 1;
    else preview.contact_messages.toMigrate += 1;
  });

  const protectedDownloads = local.downloads.filter((d) => Boolean(d.protected));

  return {
    checkedAt: new Date().toISOString(),
    beforeCounts: counts,
    preview,
    compatibilityNotes: [
      "projects.id (text slug) maps to public.projects.slug with generated UUID primary keys.",
      "certificates.issuer/date map to issuing_organization/issue_date with generated UUID primary keys.",
      "presentations & external_links resolve relatedProjectId slugs into migrated project UUID references.",
      `${protectedDownloads.length} password-protected academic marksheets remain private locally (excluded from public cloud buckets).`,
      "Existing IndexedDB records are never modified or deleted during migration."
    ]
  };
}

async function processBatches(items, batchSize, worker) {
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    await Promise.all(batch.map(worker));
  }
}

/**
 * Safely and idempotently migrates IndexedDB records + binary assets to Supabase PostgreSQL & Storage.
 */
export async function runIndexedDbToSupabaseMigration({
  batchSize = 4,
  retryKeys = null,
  entityTypes = null,
  onProgress
} = {}) {
  const startedAt = Date.now();
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured.");
  }

  await requireAdminAuthorization();
  const supabase = getSupabaseClient();
  const [local, cloudBefore] = await Promise.all([
    readLocalIndexedDbSnapshot(),
    readCloudSnapshot(supabase)
  ]);

  const beforeCounts = summarizeCounts(local, cloudBefore);
  const matchers = buildDuplicateMatchers(cloudBefore);

  const report = {
    startedAt: new Date(startedAt).toISOString(),
    beforeCounts,
    migrated: {
      projects: [],
      certificates: [],
      resume_versions: [],
      education: [],
      presentations: [],
      external_links: [],
      portfolio_settings: [],
      contact_messages: []
    },
    skippedDuplicates: {
      projects: [],
      certificates: [],
      resume_versions: [],
      education: [],
      presentations: [],
      external_links: [],
      portfolio_settings: [],
      contact_messages: []
    },
    skippedLocalPrivate: [],
    uploadedFiles: [],
    failedRecords: [],
    failedFiles: []
  };

  local.downloads
    .filter((d) => Boolean(d.protected))
    .forEach((d) => {
      report.skippedLocalPrivate.push({
        entity: "downloads",
        title: d.title || d.name,
        reason: "Protected private academic marksheet intentionally kept local rather than uploaded to a public bucket."
      });
    });

  const targetFilter = retryKeys ? new Set(retryKeys) : null;
  const entityFilter = Array.isArray(entityTypes) && entityTypes.length > 0 ? new Set(entityTypes) : null;
  const shouldProcess = (retryKey, entityName) =>
    (!entityFilter || entityFilter.has(entityName)) && (!targetFilter || targetFilter.has(retryKey));

  const totalSteps =
    local.projects.length +
    local.certificates.length +
    local.resumes.length +
    local.education.length +
    local.presentations.length +
    local.externalLinks.length +
    local.settings.filter((s) => s.key === SETTINGS_KEYS.PORTFOLIO || s.key === SETTINGS_KEYS.ABOUT).length +
    local.messages.length;

  let completedSteps = 0;
  const stepProgress = (phase, label) => {
    completedSteps += 1;
    onProgress?.({
      phase,
      label,
      current: Math.min(completedSteps, totalSteps),
      total: Math.max(1, totalSteps)
    });
  };

  // 1. PROJECTS (Sequential/batched first so UUID map is available for presentations & links)
  await processBatches(local.projects, batchSize, async (p) => {
    const retryKey = `projects:${p.id}`;
    const slug = p.slug || String(p.id);
    const slugKey = normalizeTextKey(slug);
    const repoKey = normalizeTextKey(p.githubUrl);
    const titleKey = normalizeTextKey(p.title);

    if (!shouldProcess(retryKey, "projects")) {
      stepProgress("Projects", p.title);
      return;
    }

    if (
      (slugKey && matchers.projectSlugs.has(slugKey)) ||
      (repoKey && matchers.projectRepos.has(repoKey)) ||
      (titleKey && matchers.projectTitles.has(titleKey))
    ) {
      report.skippedDuplicates.projects.push(p.title);
      stepProgress("Projects", `Skipped duplicate: ${p.title}`);
      return;
    }

    try {
      let imageUrl = "";
      let imageStoragePath = "";

      if (p.image || p.imageFileId) {
        try {
          const asset = await resolveAssetBlob({
            rawPath: p.image,
            fileId: p.imageFileId,
            preferredName: `${slug}.webp`,
            expectedKind: "image"
          });
          if (asset?.externalUrl) {
            imageUrl = asset.externalUrl;
          } else if (asset?.blob) {
            const storagePath = `migrated/${sanitizeSegment(slug)}-${sanitizeSegment(asset.fileName)}`;
            const verified = await uploadAndVerifyStorageObject({
              supabase,
              bucket: CMS_BUCKETS.PROJECTS,
              storagePath,
              blob: asset.blob,
              contentType: asset.contentType
            });
            imageUrl = verified.publicUrl;
            imageStoragePath = verified.storagePath;
            report.uploadedFiles.push(verified);
          }
        } catch (fileErr) {
          report.failedFiles.push({
            retryKey,
            entity: "projects",
            recordTitle: p.title,
            fileName: p.image || p.imageFileId,
            bucket: CMS_BUCKETS.PROJECTS,
            reason: fileErr.message
          });
        }
      }

      const technologies = normalizeTechList(p.technologies ?? p.tech ?? []);
      const payload = {
        slug,
        title: String(p.title).trim(),
        short_description: String(p.shortDescription || "").trim(),
        description: String(p.description || "").trim(),
        category: String(p.category || "Software").trim(),
        technologies,
        github_url: String(p.githubUrl || "").trim(),
        live_url: String(p.liveUrl || "").trim(),
        image_url: imageUrl,
        image_storage_path: imageStoragePath,
        screenshots: Array.isArray(p.screenshots) ? p.screenshots : [],
        ppt_embed: String(p.pptEmbed || "").trim(),
        start_date: String(p.startDate || "").trim(),
        completion_date: String(p.completionDate || "").trim(),
        project_status: String(p.projectStatus || "active").trim(),
        placeholder_tag: String(p.placeholderTag || "").trim(),
        is_featured: Boolean(p.isFeatured),
        is_published: p.isPublished !== false,
        display_order: Number(p.displayOrder ?? p.order ?? 0) || 0
      };

      const { data: inserted, error } = await supabase
        .from("projects")
        .insert(payload)
        .select("id, slug")
        .single();

      if (error) throw new Error(error.message);

      if (inserted?.slug) matchers.projectUuidBySlug.set(inserted.slug, inserted.id);
      matchers.projectSlugs.add(slugKey);
      report.migrated.projects.push(p.title);
    } catch (err) {
      report.failedRecords.push({ retryKey, entity: "projects", title: p.title, reason: err.message });
    }
    stepProgress("Projects", p.title);
  });

  // 2. CERTIFICATES (PDF + WebP preview thumbnail)
  await processBatches(local.certificates, batchSize, async (c) => {
    const retryKey = `certificates:${c.id}`;
    const org = c.issuingOrganization || c.issuer || "";
    const dupKey = `${normalizeTextKey(c.title)}::${normalizeTextKey(org)}`;

    if (!shouldProcess(retryKey, "certificates")) {
      stepProgress("Certificates", c.title);
      return;
    }

    if (matchers.certKeys.has(dupKey)) {
      report.skippedDuplicates.certificates.push(c.title);
      stepProgress("Certificates", `Skipped duplicate: ${c.title}`);
      return;
    }

    try {
      let fileUrl = "";
      let storagePath = "";
      let fileType = c.fileType || "application/pdf";

      const rawDoc = c.pdf || c.fileUrl || "";
      const docFileId = c.pdfFileId || c.fileId || "";
      if (rawDoc || docFileId) {
        try {
          const docAsset = await resolveAssetBlob({
            rawPath: rawDoc,
            fileId: docFileId,
            preferredName: `${sanitizeSegment(c.title)}.pdf`,
            expectedKind: "document"
          });
          if (docAsset?.externalUrl) {
            fileUrl = docAsset.externalUrl;
          } else if (docAsset?.blob) {
            const path = `migrated/cert-${c.id}-${sanitizeSegment(docAsset.fileName)}`;
            const verified = await uploadAndVerifyStorageObject({
              supabase,
              bucket: CMS_BUCKETS.CERTIFICATES,
              storagePath: path,
              blob: docAsset.blob,
              contentType: docAsset.contentType
            });
            fileUrl = verified.publicUrl;
            storagePath = verified.storagePath;
            fileType = docAsset.contentType;
            report.uploadedFiles.push(verified);
          }
        } catch (fileErr) {
          report.failedFiles.push({
            retryKey,
            entity: "certificates",
            recordTitle: c.title,
            fileName: rawDoc || c.fileId,
            bucket: CMS_BUCKETS.CERTIFICATES,
            reason: fileErr.message
          });
        }
      }

      let thumbnailUrl = "";
      let thumbnailStoragePath = "";
      const rawThumb = c.image || c.thumbnailUrl || "";
      if (rawThumb || c.imageFileId) {
        try {
          const imgAsset = await resolveAssetBlob({
            rawPath: rawThumb,
            fileId: c.imageFileId,
            preferredName: `${sanitizeSegment(c.title)}.webp`,
            expectedKind: "image"
          });
          if (imgAsset?.externalUrl) {
            thumbnailUrl = imgAsset.externalUrl;
          } else if (imgAsset?.blob) {
            const thumbPath = `migrated/thumb-${c.id}-${sanitizeSegment(imgAsset.fileName)}`;
            const verifiedThumb = await uploadAndVerifyStorageObject({
              supabase,
              bucket: CMS_BUCKETS.CERTIFICATES,
              storagePath: thumbPath,
              blob: imgAsset.blob,
              contentType: imgAsset.contentType
            });
            thumbnailUrl = verifiedThumb.publicUrl;
            thumbnailStoragePath = verifiedThumb.storagePath;
            report.uploadedFiles.push(verifiedThumb);
          }
        } catch (thumbErr) {
          report.failedFiles.push({
            retryKey,
            entity: "certificates",
            recordTitle: c.title,
            fileName: rawThumb || c.imageFileId,
            bucket: CMS_BUCKETS.CERTIFICATES,
            reason: thumbErr.message
          });
        }
      }

      const { error } = await supabase.from("certificates").insert({
        title: String(c.title).trim(),
        issuing_organization: String(org).trim(),
        issue_date: String(c.issueDate || c.date || "").trim(),
        category: String(c.category || "General").trim(),
        description: String(c.description || "").trim(),
        credential_url: String(c.credentialUrl || "").trim(),
        file_url: fileUrl || thumbnailUrl,
        file_type: fileType,
        storage_path: storagePath,
        thumbnail_url: thumbnailUrl,
        thumbnail_storage_path: thumbnailStoragePath,
        display_order: Number(c.displayOrder ?? c.id ?? 0) || 0,
        is_published: c.isPublished !== false
      });

      if (error) throw new Error(error.message);

      matchers.certKeys.add(dupKey);
      report.migrated.certificates.push(c.title);
    } catch (err) {
      report.failedRecords.push({ retryKey, entity: "certificates", title: c.title, reason: err.message });
    }
    stepProgress("Certificates", c.title);
  });

  // 3. RESUME VERSIONS
  for (const r of local.resumes) {
    const retryKey = `resume_versions:${r.id}`;
    const dupKey = `${normalizeTextKey(r.version)}::${normalizeTextKey(r.fileName)}`;

    if (!shouldProcess(retryKey, "resume_versions")) {
      stepProgress("Resumes", r.title);
      continue;
    }

    if (matchers.resumeKeys.has(dupKey)) {
      report.skippedDuplicates.resume_versions.push(`${r.title} (${r.version})`);
      stepProgress("Resumes", `Skipped duplicate: ${r.version}`);
      continue;
    }

    try {
      let fileUrl = "";
      let storagePath = "";
      let fileSize = Number(r.fileSize || 0);
      let fileType = r.fileType || "application/pdf";

      const rawPath = r.fileUrl || r.filePath || "";
      if (rawPath || r.fileId) {
        const asset = await resolveAssetBlob({
          rawPath,
          fileId: r.fileId,
          preferredName: r.fileName || "resume.pdf",
          expectedKind: "PDF"
        });
        if (asset?.externalUrl) {
          fileUrl = asset.externalUrl;
        } else if (asset?.blob) {
          const path = `migrated/${sanitizeSegment(r.version)}-${sanitizeSegment(asset.fileName)}`;
          const verified = await uploadAndVerifyStorageObject({
            supabase,
            bucket: CMS_BUCKETS.RESUMES,
            storagePath: path,
            blob: asset.blob,
            contentType: asset.contentType
          });
          fileUrl = verified.publicUrl;
          storagePath = verified.storagePath;
          fileSize = asset.size;
          fileType = asset.contentType;
          report.uploadedFiles.push(verified);
        }
      }

      if (!fileUrl) {
        throw new Error("Resume file could not be resolved to an uploadable asset.");
      }

      const shouldBeActive = Boolean(r.isActive) && !matchers.hasActiveCloudResume;
      const { error } = await supabase.from("resume_versions").insert({
        title: String(r.title || "Resume").trim(),
        file_name: String(r.fileName || "resume.pdf").trim(),
        file_url: fileUrl,
        storage_path: storagePath,
        file_type: fileType,
        file_size: fileSize,
        version: String(r.version || "v1.0").trim(),
        is_active: shouldBeActive,
        uploaded_at: r.uploadedAt || new Date().toISOString()
      });

      if (error) throw new Error(error.message);

      if (shouldBeActive) matchers.hasActiveCloudResume = true;
      matchers.resumeKeys.add(dupKey);
      report.migrated.resume_versions.push(`${r.title} (${r.version})`);
    } catch (err) {
      report.failedRecords.push({ retryKey, entity: "resume_versions", title: r.title, reason: err.message });
      report.failedFiles.push({
        retryKey,
        entity: "resume_versions",
        recordTitle: r.title,
        fileName: r.fileName || r.filePath,
        bucket: CMS_BUCKETS.RESUMES,
        reason: err.message
      });
    }
    stepProgress("Resumes", r.title);
  }

  // 4. EDUCATION
  await processBatches(local.education, batchSize, async (e) => {
    const retryKey = `education:${e.id}`;
    const dupKey = `${normalizeTextKey(e.institution)}::${normalizeTextKey(e.degree)}::${normalizeTextKey(e.academicYear || e.period)}`;

    if (!shouldProcess(retryKey, "education")) {
      stepProgress("Education", e.institution);
      return;
    }

    if (matchers.eduKeys.has(dupKey)) {
      report.skippedDuplicates.education.push(`${e.institution} — ${e.degree}`);
      stepProgress("Education", `Skipped duplicate: ${e.institution}`);
      return;
    }

    try {
      const { error } = await supabase.from("education").insert({
        num: String(e.num || "01").trim(),
        institution: String(e.institution).trim(),
        degree: String(e.degree).trim(),
        department: String(e.department || "").trim(),
        academic_year: String(e.academicYear || e.period || "").trim(),
        start_date: String(e.startDate || "").trim(),
        end_date: String(e.endDate || "").trim(),
        current_status: String(e.currentStatus || "").trim(),
        cgpa: String(e.cgpa || "").trim(),
        metrics: String(e.metrics || "").trim(),
        achievements: String(e.achievements || e.highlight || "").trim(),
        description: String(e.description || "").trim(),
        display_order: Number(e.displayOrder ?? 0) || 0,
        is_published: e.isPublished !== false
      });

      if (error) throw new Error(error.message);

      matchers.eduKeys.add(dupKey);
      report.migrated.education.push(`${e.institution} — ${e.degree}`);
    } catch (err) {
      report.failedRecords.push({ retryKey, entity: "education", title: e.institution, reason: err.message });
    }
    stepProgress("Education", e.institution);
  });

  // 5. PRESENTATIONS
  await processBatches(local.presentations, batchSize, async (pr) => {
    const retryKey = `presentations:${pr.id}`;
    const dupKey = `${normalizeTextKey(pr.title)}::${normalizeTextKey(pr.fileName)}`;

    if (!shouldProcess(retryKey, "presentations")) {
      stepProgress("Presentations", pr.title);
      return;
    }

    if (matchers.presKeys.has(dupKey)) {
      report.skippedDuplicates.presentations.push(pr.title);
      stepProgress("Presentations", `Skipped duplicate: ${pr.title}`);
      return;
    }

    try {
      let fileUrl = "";
      let storagePath = "";
      let fileType = pr.fileType || "application/pdf";
      let fileSize = Number(pr.fileSize || 0);

      if (pr.fileUrl || pr.fileId) {
        const asset = await resolveAssetBlob({
          rawPath: pr.fileUrl,
          fileId: pr.fileId,
          preferredName: pr.fileName || `${sanitizeSegment(pr.title)}.pdf`,
          expectedKind: "presentation"
        });
        if (asset?.externalUrl) {
          fileUrl = asset.externalUrl;
        } else if (asset?.blob) {
          const path = `migrated/${sanitizeSegment(pr.id)}-${sanitizeSegment(asset.fileName)}`;
          const verified = await uploadAndVerifyStorageObject({
            supabase,
            bucket: CMS_BUCKETS.PRESENTATIONS,
            storagePath: path,
            blob: asset.blob,
            contentType: asset.contentType
          });
          fileUrl = verified.publicUrl;
          storagePath = verified.storagePath;
          fileSize = asset.size;
          fileType = asset.contentType;
          report.uploadedFiles.push(verified);
        }
      }

      const resolvedProjectId = pr.relatedProjectId
        ? matchers.projectUuidBySlug.get(pr.relatedProjectId) || null
        : null;

      const { error } = await supabase.from("presentations").insert({
        title: String(pr.title).trim(),
        description: String(pr.description || "").trim(),
        file_name: String(pr.fileName || "").trim(),
        file_url: fileUrl,
        storage_path: storagePath,
        file_type: fileType,
        file_size: fileSize,
        thumbnail_url: String(pr.thumbnailUrl || "").trim(),
        related_project_id: resolvedProjectId,
        display_order: Number(pr.displayOrder ?? 0) || 0,
        is_published: pr.isPublished !== false
      });

      if (error) throw new Error(error.message);

      matchers.presKeys.add(dupKey);
      report.migrated.presentations.push(pr.title);
    } catch (err) {
      report.failedRecords.push({ retryKey, entity: "presentations", title: pr.title, reason: err.message });
    }
    stepProgress("Presentations", pr.title);
  });

  // 6. EXTERNAL LINKS
  await processBatches(local.externalLinks, batchSize, async (l) => {
    const retryKey = `external_links:${l.id}`;
    const dupKey = `${normalizeTextKey(l.url)}::${normalizeTextKey(l.category)}`;

    if (!shouldProcess(retryKey, "external_links")) {
      stepProgress("Links", l.title);
      return;
    }

    if (matchers.linkKeys.has(dupKey)) {
      report.skippedDuplicates.external_links.push(l.title);
      stepProgress("Links", `Skipped duplicate: ${l.title}`);
      return;
    }

    try {
      const resolvedProjectId = l.relatedProjectId
        ? matchers.projectUuidBySlug.get(l.relatedProjectId) || null
        : null;

      const { error } = await supabase.from("external_links").insert({
        title: String(l.title).trim(),
        url: String(l.url).trim(),
        description: String(l.description || "").trim(),
        category: String(l.category || "GitHub repositories").trim(),
        related_project_id: resolvedProjectId,
        display_order: Number(l.displayOrder ?? 0) || 0,
        is_published: l.isPublished !== false
      });

      if (error) throw new Error(error.message);

      matchers.linkKeys.add(dupKey);
      report.migrated.external_links.push(l.title);
    } catch (err) {
      report.failedRecords.push({ retryKey, entity: "external_links", title: l.title, reason: err.message });
    }
    stepProgress("Links", l.title);
  });

  // 7. PORTFOLIO SETTINGS & ABOUT CONTENT (do NOT overwrite existing cloud settings)
  const settingsItems = local.settings.filter(
    (s) => s.key === SETTINGS_KEYS.PORTFOLIO || s.key === SETTINGS_KEYS.ABOUT
  );
  for (const s of settingsItems) {
    const retryKey = `portfolio_settings:${s.key}`;
    if (!shouldProcess(retryKey, "portfolio_settings")) {
      stepProgress("Settings", s.key);
      continue;
    }
    if (matchers.settingKeys.has(s.key)) {
      report.skippedDuplicates.portfolio_settings.push(s.key);
      stepProgress("Settings", `Skipped duplicate: ${s.key}`);
      continue;
    }
    try {
      const { error } = await supabase.from("portfolio_settings").insert({
        key: s.key,
        value: s.value
      });
      if (error) throw new Error(error.message);
      matchers.settingKeys.add(s.key);
      report.migrated.portfolio_settings.push(s.key);
    } catch (err) {
      report.failedRecords.push({ retryKey, entity: "portfolio_settings", title: s.key, reason: err.message });
    }
    stepProgress("Settings", s.key);
  }

  // 8. LOCAL CONTACT MESSAGES (only if present in IndexedDB)
  await processBatches(local.messages, batchSize, async (m) => {
    const retryKey = `contact_messages:${m.id}`;
    const sig = `${normalizeTextKey(m.email)}::${String(m.createdAt || "").slice(0, 19)}`;

    if (!shouldProcess(retryKey, "contact_messages")) {
      stepProgress("Messages", m.email);
      return;
    }

    if (
      (m.externalMessageId && matchers.msgExternalIds.has(m.externalMessageId)) ||
      matchers.msgSignatures.has(sig)
    ) {
      report.skippedDuplicates.contact_messages.push(m.subject || m.email);
      stepProgress("Messages", `Skipped duplicate: ${m.email}`);
      return;
    }

    try {
      const { error } = await supabase.from("contact_messages").insert({
        sender_name: String(m.name || "Visitor").trim(),
        sender_email: String(m.email || "").trim(),
        subject: String(m.subject || "General Inquiry").trim(),
        phone: String(m.phone || "").trim(),
        message: String(m.message || "").trim(),
        received_at: m.createdAt || new Date().toISOString(),
        read_status: Boolean(m.isRead),
        source: m.source || "portfolio_form",
        external_message_id: m.externalMessageId || null,
        gmail_thread_id: m.gmailThreadId || "",
        raw_headers: m.rawHeaders || {},
        delivery_status: m.deliveryStatus || "SAVED"
      });

      if (error) throw new Error(error.message);

      matchers.msgSignatures.add(sig);
      report.migrated.contact_messages.push(m.subject || m.email);
    } catch (err) {
      report.failedRecords.push({
        retryKey,
        entity: "contact_messages",
        title: m.subject || m.email,
        reason: err.message
      });
    }
    stepProgress("Messages", m.email);
  });

  const cloudAfter = await readCloudSnapshot(supabase);
  const localAfter = await readLocalIndexedDbSnapshot();
  report.afterCounts = summarizeCounts(localAfter, cloudAfter);
  report.durationMs = Date.now() - startedAt;
  report.completedAt = new Date().toISOString();

  return report;
}
