import { getSupabaseClient, isSupabaseConfigured } from "./cmsClient";
import { fetchAllSupabaseRows, mergeCloudAndLocal, normalizeKeyPart } from "./mergeUtils";
import { CMS_BUCKETS, deleteCmsStorageObject } from "./storageService";
import { getProjects as getLocalProjects, saveProject as saveLocalProject, removeProject as removeLocalProject } from "../contentService";
import { projectsData as fallbackProjects } from "../../data/projectsData";
import { normalizeTechList } from "../../utils/formatting";
import { validateProject } from "../../utils/validation";

function mapDbToProject(row) {
  const technologies = normalizeTechList(row.technologies || []);
  const hasImage = Boolean(row.image_url);
  return {
    id: row.id,
    slug: row.slug || row.id,
    order: row.display_order ?? 0,
    displayOrder: row.display_order ?? 0,
    title: row.title,
    shortDescription: row.short_description || "",
    description: row.description || "",
    category: row.category || "Software",
    technologies,
    tech: technologies,
    githubUrl: row.github_url || "",
    liveUrl: row.live_url || "",
    image: row.image_url || null,
    imageUrl: row.image_url || "",
    imageStoragePath: row.image_storage_path || "",
    screenshots: Array.isArray(row.screenshots) ? row.screenshots : [],
    relatedPptId: row.related_ppt_id || "",
    pptEmbed: row.ppt_embed || "",
    startDate: row.start_date || "",
    completionDate: row.completion_date || "",
    projectStatus: row.project_status || "active",
    imageStatus: row.image_status || (hasImage ? "available" : "placeholder"),
    placeholderTag: row.placeholder_tag || "",
    isFeatured: Boolean(row.is_featured),
    isPublished: row.is_published !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function fetchProjects({ publishedOnly = false } = {}) {
  let localRaw = [];
  try {
    localRaw = await getLocalProjects();
  } catch (err) {
    console.warn("[CMS] Local projects read failed, using static fallback:", err.message);
    localRaw = fallbackProjects;
  }

  const normalizedLocal = (localRaw && localRaw.length > 0 ? localRaw : fallbackProjects).map((p, idx) => ({
    ...p,
    source: "local",
    displayOrder: p.displayOrder ?? p.order ?? idx + 1,
    isPublished: p.isPublished !== false,
    isFeatured: Boolean(p.isFeatured),
    shortDescription: p.shortDescription || "",
    screenshots: Array.isArray(p.screenshots) ? p.screenshots : [],
    relatedPptId: p.relatedPptId || ""
  }));

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      const cloudRaw = await fetchAllSupabaseRows((from, to) =>
        supabase
          .from("projects")
          .select("*")
          .order("display_order", { ascending: true })
          .order("created_at", { ascending: true })
          .range(from, to)
      );

      const merged = mergeCloudAndLocal({
        cloudRows: cloudRaw.map((row) => ({ ...mapDbToProject(row), source: "cloud" })),
        localRows: normalizedLocal,
        getKey: (p) => normalizeKeyPart(p.slug || p.githubUrl || p.title),
        sortCompare: (a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999)
      });

      return publishedOnly ? merged.filter((p) => p.isPublished !== false) : merged;
    } catch (err) {
      console.warn("[CMS] Projects fetch failed, using IndexedDB fallback:", err.message);
    }
  }

  const sortedLocal = [...normalizedLocal].sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
  return publishedOnly ? sortedLocal.filter((p) => p.isPublished !== false) : sortedLocal;
}

export async function saveProjectRecord(projectInput) {
  const errors = validateProject(projectInput);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0]);
  }

  const technologies = normalizeTechList(projectInput.technologies ?? projectInput.tech ?? []);
  const imageUrl = String(projectInput.imageUrl || projectInput.image || "").trim();
  const hasImage = Boolean(imageUrl || projectInput.imageFileId);

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const slug =
      String(projectInput.slug || projectInput.title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") || `project-${Date.now()}`;

    const payload = {
      slug,
      title: String(projectInput.title).trim(),
      short_description: String(projectInput.shortDescription || "").trim(),
      description: String(projectInput.description).trim(),
      category: String(projectInput.category || "Software").trim(),
      technologies,
      github_url: String(projectInput.githubUrl || "").trim(),
      live_url: String(projectInput.liveUrl || "").trim(),
      image_url: imageUrl,
      image_storage_path: String(projectInput.imageStoragePath || "").trim(),
      screenshots: Array.isArray(projectInput.screenshots) ? projectInput.screenshots : [],
      related_ppt_id: projectInput.relatedPptId || null,
      ppt_embed: String(projectInput.pptEmbed || "").trim(),
      start_date: String(projectInput.startDate || "").trim(),
      completion_date: String(projectInput.completionDate || "").trim(),
      project_status: String(projectInput.projectStatus || "active").trim(),
      image_status: hasImage ? "available" : "placeholder",
      placeholder_tag: String(projectInput.placeholderTag || "").trim(),
      is_featured: Boolean(projectInput.isFeatured),
      is_published: projectInput.isPublished !== false,
      display_order: Number(projectInput.displayOrder ?? projectInput.order ?? 0) || 0
    };

    const isUuid = typeof projectInput.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(projectInput.id);
    if (isUuid) {
      const { data, error } = await supabase
        .from("projects")
        .update(payload)
        .eq("id", projectInput.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return mapDbToProject(data);
    }

    const { data, error } = await supabase
      .from("projects")
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return mapDbToProject(data);
  }

  return saveLocalProject({
    ...projectInput,
    technologies,
    image: imageUrl || null,
    order: Number(projectInput.displayOrder ?? projectInput.order ?? 99) || 99,
    displayOrder: Number(projectInput.displayOrder ?? projectInput.order ?? 99) || 99,
    isFeatured: Boolean(projectInput.isFeatured),
    isPublished: projectInput.isPublished !== false,
    shortDescription: String(projectInput.shortDescription || "").trim(),
    screenshots: Array.isArray(projectInput.screenshots) ? projectInput.screenshots : [],
    relatedPptId: String(projectInput.relatedPptId || "").trim(),
    startDate: String(projectInput.startDate || "").trim(),
    completionDate: String(projectInput.completionDate || "").trim()
  });
}

export async function deleteProjectRecord(project) {
  if (!project?.id) return;
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from("projects").delete().eq("id", project.id);
    if (error) throw new Error(error.message || "Failed to delete project.");
    await deleteCmsStorageObject(CMS_BUCKETS.PROJECTS, project.imageStoragePath, null);
    for (const shot of project.screenshots || []) {
      if (shot?.storagePath) {
        await deleteCmsStorageObject(CMS_BUCKETS.PROJECTS, shot.storagePath, null);
      }
    }
    return;
  }

  await removeLocalProject(project.id);
  if (project.imageFileId) {
    await deleteCmsStorageObject(CMS_BUCKETS.PROJECTS, null, project.imageFileId);
  }
  for (const shot of project.screenshots || []) {
    if (shot?.fileId) {
      await deleteCmsStorageObject(CMS_BUCKETS.PROJECTS, null, shot.fileId);
    }
  }
}
