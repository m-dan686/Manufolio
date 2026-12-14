const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return UUID_REGEX.test(String(value || "").trim());
}

export function normalizeKeyPart(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * Paginates a Supabase query cleanly so large collections (>1000 rows) are retrieved in full.
 */
export async function fetchAllSupabaseRows(buildPagedQuery, pageSize = 500) {
  const collected = [];
  let offset = 0;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await buildPagedQuery(offset, offset + pageSize - 1);
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    collected.push(...rows);
    hasMore = rows.length === pageSize;
    offset += pageSize;
  }

  return collected;
}

/**
 * Non-destructively merges cloud records with un-migrated IndexedDB/local records.
 * Cloud records take precedence on matching keys; existing local records are preserved without duplicates.
 */
export function mergeCloudAndLocal({ cloudRows = [], localRows = [], getKey, sortCompare }) {
  const merged = [];
  const seenKeys = new Set();

  for (const row of cloudRows) {
    const key = getKey(row);
    if (key) seenKeys.add(key);
    merged.push({ ...row, source: row.source || "cloud" });
  }

  for (const local of localRows) {
    const key = getKey(local);
    if (key && seenKeys.has(key)) continue;
    if (key) seenKeys.add(key);
    merged.push({ ...local, source: local.source || "local" });
  }

  if (sortCompare) {
    merged.sort(sortCompare);
  }
  return merged;
}
