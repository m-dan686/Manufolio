import { STORE_NAMES } from "../database/schema";
import {
  getAllRecords,
  getRecordByKey,
  putRecord,
  deleteRecord
} from "../database/db";
import { ensureDatabaseSeeded } from "../database/seed";
import { validateUploadedFile } from "../utils/validation";
import { resolveAssetUrl } from "../utils/formatting";

/**
 * Reads a File object into a base64 Data URL for reliable IndexedDB storage and cross-session rendering.
 * @param {File} file
 * @returns {Promise<string>}
 */
export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

/**
 * Stores an uploaded file in IndexedDB `files` object store (never in localStorage).
 * @param {File} file
 * @param {{ maxBytes?: number, allowedTypes?: string[] }} options
 */
export async function storeUploadedFile(file, options = {}) {
  const check = validateUploadedFile(file, options);
  if (!check.valid) {
    throw new Error(check.error);
  }

  await ensureDatabaseSeeded();
  const dataUrl = await readFileAsDataUrl(file);
  const id = `file_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const record = {
    id,
    name: file.name,
    mimeType: file.type || "application/octet-stream",
    size: file.size,
    dataUrl,
    createdAt: new Date().toISOString()
  };

  await putRecord(STORE_NAMES.FILES, record);
  return record;
}

export async function getStoredFile(fileId) {
  if (!fileId) return null;
  await ensureDatabaseSeeded();
  return getRecordByKey(STORE_NAMES.FILES, fileId);
}

export async function getAllStoredFiles() {
  await ensureDatabaseSeeded();
  const files = await getAllRecords(STORE_NAMES.FILES);
  return (files || []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function deleteStoredFile(fileId) {
  if (!fileId) return;
  await ensureDatabaseSeeded();
  await deleteRecord(STORE_NAMES.FILES, fileId);
}

/**
 * Triggers a browser file download from either an IndexedDB fileId or a static asset path.
 * @param {{ fileId?: string, filePath?: string, name?: string, title?: string }} resource
 */
export async function triggerResourceDownload(resource) {
  if (!resource) return;
  let href = "";
  const fileName = resource.name || `${resource.title || "document"}.pdf`;

  if (resource.fileId) {
    const fileRecord = await getStoredFile(resource.fileId);
    if (!fileRecord || !fileRecord.dataUrl) {
      throw new Error("Uploaded file could not be found in IndexedDB.");
    }
    href = fileRecord.dataUrl;
  } else {
    href = resolveAssetUrl(resource.filePath || resource.path || "");
  }

  if (!href) {
    throw new Error("No valid file path or stored file is available.");
  }

  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
