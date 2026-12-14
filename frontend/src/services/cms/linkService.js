import { STORE_NAMES } from "../../database/schema";
import { getAllRecords, putRecord, deleteRecord } from "../../database/db";
import { ensureDatabaseSeeded, SEED_LINKS } from "../../database/seed";
import { getSupabaseClient, isSupabaseConfigured } from "./cmsClient";
import { fetchAllSupabaseRows, mergeCloudAndLocal, normalizeKeyPart } from "./mergeUtils";
import { validateExternalLink } from "../../utils/validation";

export const LINK_CATEGORIES = [
  "GitHub repositories",
  "LinkedIn",
  "Personal website",
  "Live project demonstrations",
  "Project documentation",
  "Research publications",
  "Project presentations",
  "Certifications and credentials"
];

function mapDbToLink(row) {
  return {
    id: row.id,
    title: row.title,
    url: row.url,
    description: row.description || "",
    category: row.category || "GitHub repositories",
    relatedProjectId: row.related_project_id || "",
    displayOrder: row.display_order ?? 0,
    isPublished: row.is_published !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function fetchExternalLinks({ publishedOnly = false } = {}) {
  await ensureDatabaseSeeded();
  const localRaw = await getAllRecords(STORE_NAMES.EXTERNAL_LINKS);
  const normalizedLocal = (localRaw && localRaw.length > 0 ? localRaw : SEED_LINKS).map((l, idx) => ({
    ...l,
    source: "local",
    displayOrder: l.displayOrder ?? idx + 1,
    isPublished: l.isPublished !== false
  }));

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      const cloudRaw = await fetchAllSupabaseRows((from, to) =>
        supabase
          .from("external_links")
          .select("*")
          .order("display_order", { ascending: true })
          .order("created_at", { ascending: true })
          .range(from, to)
      );

      const merged = mergeCloudAndLocal({
        cloudRows: cloudRaw.map((row) => ({ ...mapDbToLink(row), source: "cloud" })),
        localRows: normalizedLocal,
        getKey: (l) => `${normalizeKeyPart(l.url)}::${normalizeKeyPart(l.category)}`,
        sortCompare: (a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999)
      });

      return publishedOnly ? merged.filter((l) => l.isPublished !== false) : merged;
    } catch (err) {
      console.warn("[CMS] Links fetch failed, using IndexedDB fallback:", err.message);
    }
  }

  const sorted = [...normalizedLocal].sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
  return publishedOnly ? sorted.filter((l) => l.isPublished !== false) : sorted;
}

export async function saveExternalLink(input) {
  const errors = validateExternalLink(input);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0]);
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const payload = {
      title: String(input.title).trim(),
      url: String(input.url).trim(),
      description: String(input.description || "").trim(),
      category: String(input.category || "GitHub repositories").trim(),
      related_project_id: input.relatedProjectId || null,
      display_order: Number(input.displayOrder ?? 0) || 0,
      is_published: input.isPublished !== false
    };

    const isUuid = typeof input.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(input.id);
    if (isUuid) {
      const { data, error } = await supabase
        .from("external_links")
        .update(payload)
        .eq("id", input.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return mapDbToLink(data);
    }

    const { data, error } = await supabase
      .from("external_links")
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return mapDbToLink(data);
  }

  await ensureDatabaseSeeded();
  const existing = await getAllRecords(STORE_NAMES.EXTERNAL_LINKS);
  const record = {
    id: input.id || `link-${Date.now()}`,
    title: String(input.title).trim(),
    url: String(input.url).trim(),
    description: String(input.description || "").trim(),
    category: String(input.category || "GitHub repositories").trim(),
    relatedProjectId: String(input.relatedProjectId || "").trim(),
    displayOrder: Number(input.displayOrder ?? existing.length + 1) || existing.length + 1,
    isPublished: input.isPublished !== false
  };
  await putRecord(STORE_NAMES.EXTERNAL_LINKS, record);
  return record;
}

export async function deleteExternalLink(id) {
  if (!id) return;
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from("external_links").delete().eq("id", id);
    if (error) throw new Error(error.message || "Failed to delete external link.");
    return;
  }

  await ensureDatabaseSeeded();
  await deleteRecord(STORE_NAMES.EXTERNAL_LINKS, id);
}
