import { STORE_NAMES } from "../database/schema";
import {
  getAllRecords,
  putRecord,
  deleteRecord,
  getRecordByKey
} from "../database/db";
import { ensureDatabaseSeeded, SETTINGS_KEYS } from "../database/seed";
import { projectsData as fallbackProjects } from "../data/projectsData";
import { certificatesData as fallbackCertificates } from "../data/certificatesData";
import { downloadsData as fallbackDownloads } from "../data/downloadsData";
import { aboutData as fallbackAbout } from "../data/aboutData";
import { normalizeTechList } from "../utils/formatting";
import {
  validateProject,
  validateCertificate,
  validateDownloadResource
} from "../utils/validation";

function nextNumericId(items) {
  const max = items.reduce((acc, item) => {
    const n = Number(item.id);
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 0);
  return max + 1;
}

function normalizeProject(project) {
  const technologies = normalizeTechList(project.technologies ?? project.tech ?? []);
  const hasImage = Boolean(project.image || project.imageFileId);
  return {
    ...project,
    technologies,
    tech: technologies,
    image: project.image || null,
    imageStatus: project.imageStatus || (hasImage ? "available" : "placeholder"),
    projectStatus: project.projectStatus || "active"
  };
}

/* ── PROJECTS ─────────────────────────────────────────────────────────────── */
export async function getProjects() {
  try {
    await ensureDatabaseSeeded();
    const list = await getAllRecords(STORE_NAMES.PROJECTS);
    return (list || [])
      .map(normalizeProject)
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  } catch (err) {
    console.warn("[CONTENT] Falling back to static projectsData:", err);
    return fallbackProjects.map(normalizeProject);
  }
}

export async function saveProject(projectInput) {
  const errors = validateProject(projectInput);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0]);
  }
  await ensureDatabaseSeeded();
  const existing = await getAllRecords(STORE_NAMES.PROJECTS);
  const id =
    projectInput.id ||
    String(projectInput.title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") ||
    `project-${nextNumericId(existing)}`;

  const technologies = normalizeTechList(projectInput.technologies ?? projectInput.tech ?? []);
  const image = projectInput.image ? String(projectInput.image).trim() : null;
  const imageFileId = projectInput.imageFileId ? String(projectInput.imageFileId).trim() : "";
  const hasImage = Boolean(image || imageFileId);

  const record = {
    id,
    title: String(projectInput.title).trim(),
    description: String(projectInput.description).trim(),
    technologies,
    tech: technologies,
    image,
    imageFileId,
    imageStatus: hasImage ? "available" : "placeholder",
    projectStatus: String(projectInput.projectStatus || "active").trim(),
    placeholderTag: String(projectInput.placeholderTag || "").trim(),
    pptEmbed: String(projectInput.pptEmbed || "").trim(),
    githubUrl: String(projectInput.githubUrl || "").trim(),
    liveUrl: String(projectInput.liveUrl || "").trim(),
    category: String(projectInput.category || "Software").trim(),
    updatedAt: new Date().toISOString()
  };

  await putRecord(STORE_NAMES.PROJECTS, record);
  return record;
}

export async function removeProject(id) {
  await ensureDatabaseSeeded();
  await deleteRecord(STORE_NAMES.PROJECTS, id);
}

/* ── CERTIFICATES ─────────────────────────────────────────────────────────── */
export async function getCertificates() {
  try {
    await ensureDatabaseSeeded();
    const list = await getAllRecords(STORE_NAMES.CERTIFICATES);
    return (list || []).sort((a, b) => Number(a.id) - Number(b.id));
  } catch (err) {
    console.warn("[CONTENT] Falling back to static certificatesData:", err);
    return fallbackCertificates;
  }
}

export async function saveCertificate(certInput) {
  const errors = validateCertificate(certInput);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0]);
  }
  await ensureDatabaseSeeded();
  const existing = await getAllRecords(STORE_NAMES.CERTIFICATES);
  const id = certInput.id ? Number(certInput.id) || certInput.id : nextNumericId(existing);

  const record = {
    id,
    title: String(certInput.title).trim(),
    issuer: String(certInput.issuer || "Verified Credential").trim(),
    category: String(certInput.category || "General").trim(),
    date: String(certInput.date || "").trim(),
    image: String(certInput.image || "").trim(),
    imageFileId: String(certInput.imageFileId || "").trim(),
    pdf: String(certInput.pdf || certInput.image || "").trim(),
    pdfFileId: String(certInput.pdfFileId || "").trim(),
    updatedAt: new Date().toISOString()
  };

  await putRecord(STORE_NAMES.CERTIFICATES, record);
  return record;
}

export async function removeCertificate(id) {
  await ensureDatabaseSeeded();
  await deleteRecord(STORE_NAMES.CERTIFICATES, id);
}

/* ── DOWNLOADS ────────────────────────────────────────────────────────────── */
export async function getDownloads() {
  try {
    await ensureDatabaseSeeded();
    const list = await getAllRecords(STORE_NAMES.DOWNLOADS);
    return list || [];
  } catch (err) {
    console.warn("[CONTENT] Falling back to static downloadsData:", err);
    return fallbackDownloads;
  }
}

export async function saveDownloadResource(resourceInput) {
  const errors = validateDownloadResource(resourceInput);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0]);
  }
  await ensureDatabaseSeeded();

  const id =
    resourceInput.id ||
    `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const record = {
    id,
    title: String(resourceInput.title).trim(),
    name: String(resourceInput.name).trim(),
    filePath: String(resourceInput.filePath || "").trim(),
    fileId: resourceInput.fileId || "",
    category: String(resourceInput.category || "Document").trim(),
    protected: Boolean(resourceInput.protected),
    updatedAt: new Date().toISOString()
  };

  await putRecord(STORE_NAMES.DOWNLOADS, record);
  return record;
}

export async function removeDownloadResource(id) {
  await ensureDatabaseSeeded();
  await deleteRecord(STORE_NAMES.DOWNLOADS, id);
}

import { getSupabaseClient, isSupabaseConfigured } from "./cms/cmsClient";

/* ── ABOUT CONTENT ────────────────────────────────────────────────────────── */
export async function getAboutContent() {
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from("portfolio_settings")
        .select("value")
        .eq("key", SETTINGS_KEYS.ABOUT)
        .maybeSingle();
      if (!error && data?.value) {
        return data.value;
      }
    } catch (err) {
      console.warn("[CONTENT] Supabase About fetch failed, using IndexedDB fallback:", err.message);
    }
  }

  try {
    await ensureDatabaseSeeded();
    const entry = await getRecordByKey(STORE_NAMES.SETTINGS, SETTINGS_KEYS.ABOUT);
    return entry?.value || fallbackAbout;
  } catch (err) {
    console.warn("[CONTENT] Falling back to static aboutData:", err);
    return fallbackAbout;
  }
}

export async function saveAboutContent(nextAbout) {
  const merged = {
    ...fallbackAbout,
    ...nextAbout
  };

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from("portfolio_settings").upsert({
      key: SETTINGS_KEYS.ABOUT,
      value: merged
    });
    if (error) throw new Error(error.message || "Failed to save About content.");
    return merged;
  }

  await ensureDatabaseSeeded();
  await putRecord(STORE_NAMES.SETTINGS, {
    key: SETTINGS_KEYS.ABOUT,
    value: merged
  });
  return merged;
}
