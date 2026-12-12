/**
 * Resolves a static public path, external URL, or data/blob URL safely.
 * @param {string} path
 * @returns {string}
 */
export function resolveAssetUrl(path) {
  if (!path || typeof path !== "string") return "";
  const trimmed = path.trim();
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }

  const base = import.meta.env.BASE_URL || "/";
  const cleanBase = base.endsWith("/") ? base : `${base}/`;
  const cleanPath = trimmed.startsWith("/") ? trimmed.slice(1) : trimmed;
  return `${cleanBase}${cleanPath}`;
}

/**
 * Formats an ISO date string or timestamp into a readable locale string.
 * @param {string|number|Date} value
 * @returns {string}
 */
export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
}

/**
 * Formats a byte count into human-readable units.
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${value.toFixed(index === 0 ? 0 : 2)} ${units[index]}`;
}

/**
 * Normalizes a string or comma-separated tech list into a clean array of strings.
 * @param {string|string[]} techInput
 * @returns {string[]}
 */
export function normalizeTechList(techInput) {
  if (Array.isArray(techInput)) {
    return techInput.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof techInput === "string") {
    return techInput
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}
