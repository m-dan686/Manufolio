import { STORE_NAMES } from "../../database/schema";
import { getAllRecords, putRecord, deleteRecord } from "../../database/db";
import { ensureDatabaseSeeded, SEED_EDUCATION } from "../../database/seed";
import { getSupabaseClient, isSupabaseConfigured } from "./cmsClient";
import { fetchAllSupabaseRows, mergeCloudAndLocal, normalizeKeyPart } from "./mergeUtils";

function mapDbToEducation(row) {
  return {
    id: row.id,
    num: row.num || "01",
    institution: row.institution,
    degree: row.degree,
    department: row.department || "",
    academicYear: row.academic_year || "",
    period: row.academic_year || `${row.start_date || ""}${row.end_date ? ` – ${row.end_date}` : ""}`,
    startDate: row.start_date || "",
    endDate: row.end_date || "",
    currentStatus: row.current_status || "",
    cgpa: row.cgpa || "",
    metrics: row.metrics || (row.cgpa ? `CGPA: ${row.cgpa}` : ""),
    achievements: row.achievements || "",
    highlight: row.achievements || row.description || "",
    description: row.description || "",
    displayOrder: row.display_order ?? 0,
    isPublished: row.is_published !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function fetchEducation({ publishedOnly = false } = {}) {
  await ensureDatabaseSeeded();
  const localRaw = await getAllRecords(STORE_NAMES.EDUCATION);
  const normalizedLocal = (localRaw && localRaw.length > 0 ? localRaw : SEED_EDUCATION).map((e, idx) => ({
    ...e,
    source: "local",
    displayOrder: e.displayOrder ?? idx + 1,
    isPublished: e.isPublished !== false
  }));

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      const cloudRaw = await fetchAllSupabaseRows((from, to) =>
        supabase
          .from("education")
          .select("*")
          .order("display_order", { ascending: true })
          .order("created_at", { ascending: true })
          .range(from, to)
      );

      const merged = mergeCloudAndLocal({
        cloudRows: cloudRaw.map((row) => ({ ...mapDbToEducation(row), source: "cloud" })),
        localRows: normalizedLocal,
        getKey: (e) =>
          `${normalizeKeyPart(e.institution)}::${normalizeKeyPart(e.degree)}::${normalizeKeyPart(e.academicYear || e.period)}`,
        sortCompare: (a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999)
      });

      return publishedOnly ? merged.filter((e) => e.isPublished !== false) : merged;
    } catch (err) {
      console.warn("[CMS] Education fetch failed, using IndexedDB fallback:", err.message);
    }
  }

  const sorted = [...normalizedLocal].sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
  return publishedOnly ? sorted.filter((e) => e.isPublished !== false) : sorted;
}

export async function saveEducationEntry(input) {
  if (!String(input?.institution || "").trim()) {
    throw new Error("Institution name is required.");
  }
  if (!String(input?.degree || "").trim()) {
    throw new Error("Degree / program is required.");
  }

  const academicYear = String(
    input.academicYear || input.period || `${input.startDate || ""}${input.endDate ? ` – ${input.endDate}` : ""}`
  ).trim();
  const cgpa = String(input.cgpa || "").trim();
  const metrics = String(input.metrics || (cgpa ? `CGPA: ${cgpa}` : "")).trim();
  const achievements = String(input.achievements || input.highlight || "").trim();

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const payload = {
      num: String(input.num || "01").trim(),
      institution: String(input.institution).trim(),
      degree: String(input.degree).trim(),
      department: String(input.department || "").trim(),
      academic_year: academicYear,
      start_date: String(input.startDate || "").trim(),
      end_date: String(input.endDate || "").trim(),
      current_status: String(input.currentStatus || "").trim(),
      cgpa,
      metrics,
      achievements,
      description: String(input.description || achievements).trim(),
      display_order: Number(input.displayOrder ?? 0) || 0,
      is_published: input.isPublished !== false
    };

    if (input.id && typeof input.id === "string" && input.id.includes("-") && !input.id.startsWith("edu-")) {
      const { data, error } = await supabase
        .from("education")
        .update(payload)
        .eq("id", input.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return mapDbToEducation(data);
    }

    const { data, error } = await supabase
      .from("education")
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return mapDbToEducation(data);
  }

  await ensureDatabaseSeeded();
  const existing = await getAllRecords(STORE_NAMES.EDUCATION);
  const id = input.id || `edu-${Date.now()}`;
  const record = {
    id,
    num: String(input.num || String(existing.length + 1).padStart(2, "0")).trim(),
    institution: String(input.institution).trim(),
    degree: String(input.degree).trim(),
    department: String(input.department || "").trim(),
    academicYear,
    period: academicYear,
    startDate: String(input.startDate || "").trim(),
    endDate: String(input.endDate || "").trim(),
    currentStatus: String(input.currentStatus || "").trim(),
    cgpa,
    metrics,
    achievements,
    highlight: achievements || String(input.description || "").trim(),
    description: String(input.description || achievements).trim(),
    displayOrder: Number(input.displayOrder ?? existing.length + 1) || existing.length + 1,
    isPublished: input.isPublished !== false
  };
  await putRecord(STORE_NAMES.EDUCATION, record);
  return record;
}

export async function deleteEducationEntry(id) {
  if (!id) return;
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from("education").delete().eq("id", id);
    if (error) throw new Error(error.message || "Failed to delete education entry.");
    return;
  }

  await ensureDatabaseSeeded();
  await deleteRecord(STORE_NAMES.EDUCATION, id);
}
