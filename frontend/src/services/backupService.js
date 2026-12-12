import { STORE_NAMES, DB_NAME, DB_VERSION } from "../database/schema";
import { getAllRecords, bulkPutRecords, countRecords } from "../database/db";
import { ensureDatabaseSeeded, resetToDefaultSeed } from "../database/seed";
import { validateBackupPayload } from "../utils/validation";
import { getThemePreference, setThemePreference } from "./settingsService";

/**
 * Exports all IndexedDB object stores and theme preference as a structured backup object.
 */
export async function exportFullBackup() {
  await ensureDatabaseSeeded();

  const [messages, projects, certificates, downloads, settings, files] = await Promise.all([
    getAllRecords(STORE_NAMES.MESSAGES),
    getAllRecords(STORE_NAMES.PROJECTS),
    getAllRecords(STORE_NAMES.CERTIFICATES),
    getAllRecords(STORE_NAMES.DOWNLOADS),
    getAllRecords(STORE_NAMES.SETTINGS),
    getAllRecords(STORE_NAMES.FILES)
  ]);

  return {
    app: "Manufolio",
    schemaVersion: DB_VERSION,
    database: DB_NAME,
    exportedAt: new Date().toISOString(),
    preferences: {
      theme: getThemePreference()
    },
    stores: {
      messages: messages || [],
      projects: projects || [],
      certificates: certificates || [],
      downloads: downloads || [],
      settings: settings || [],
      files: files || []
    }
  };
}

/**
 * Validates and restores a previously exported Manufolio JSON backup into IndexedDB.
 * @param {unknown} payload
 */
export async function restoreFromBackup(payload) {
  const check = validateBackupPayload(payload);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const { stores, preferences } = payload;

  const restoreTasks = [];
  if (Array.isArray(stores.messages)) {
    restoreTasks.push(bulkPutRecords(STORE_NAMES.MESSAGES, stores.messages, true));
  }
  if (Array.isArray(stores.projects)) {
    restoreTasks.push(bulkPutRecords(STORE_NAMES.PROJECTS, stores.projects, true));
  }
  if (Array.isArray(stores.certificates)) {
    restoreTasks.push(bulkPutRecords(STORE_NAMES.CERTIFICATES, stores.certificates, true));
  }
  if (Array.isArray(stores.downloads)) {
    restoreTasks.push(bulkPutRecords(STORE_NAMES.DOWNLOADS, stores.downloads, true));
  }
  if (Array.isArray(stores.settings)) {
    restoreTasks.push(bulkPutRecords(STORE_NAMES.SETTINGS, stores.settings, true));
  }
  if (Array.isArray(stores.files)) {
    restoreTasks.push(bulkPutRecords(STORE_NAMES.FILES, stores.files, true));
  }

  await Promise.all(restoreTasks);

  if (preferences && (preferences.theme === "dark" || preferences.theme === "light")) {
    setThemePreference(preferences.theme);
  }

  return {
    restoredAt: new Date().toISOString(),
    counts: {
      messages: Array.isArray(stores.messages) ? stores.messages.length : 0,
      projects: Array.isArray(stores.projects) ? stores.projects.length : 0,
      certificates: Array.isArray(stores.certificates) ? stores.certificates.length : 0,
      downloads: Array.isArray(stores.downloads) ? stores.downloads.length : 0,
      files: Array.isArray(stores.files) ? stores.files.length : 0
    }
  };
}

/**
 * Inspects IndexedDB record counts and browser StorageManager quota estimates.
 */
export async function getStorageOverview() {
  await ensureDatabaseSeeded();

  const [messagesCount, projectsCount, certificatesCount, downloadsCount, files, settingsCount] =
    await Promise.all([
      countRecords(STORE_NAMES.MESSAGES),
      countRecords(STORE_NAMES.PROJECTS),
      countRecords(STORE_NAMES.CERTIFICATES),
      countRecords(STORE_NAMES.DOWNLOADS),
      getAllRecords(STORE_NAMES.FILES),
      countRecords(STORE_NAMES.SETTINGS)
    ]);

  const uploadedFilesBytes = (files || []).reduce((sum, f) => sum + (Number(f.size) || 0), 0);

  let estimate = null;
  if (typeof navigator !== "undefined" && navigator.storage && navigator.storage.estimate) {
    try {
      estimate = await navigator.storage.estimate();
    } catch {
      estimate = null;
    }
  }

  return {
    database: DB_NAME,
    version: DB_VERSION,
    counts: {
      messages: messagesCount,
      projects: projectsCount,
      certificates: certificatesCount,
      downloads: downloadsCount,
      files: (files || []).length,
      settings: settingsCount
    },
    uploadedFilesBytes,
    quotaBytes: estimate?.quota ?? null,
    usageBytes: estimate?.usage ?? null
  };
}

export { resetToDefaultSeed };
