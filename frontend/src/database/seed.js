import { STORE_NAMES } from "./schema";
import {
  openDatabase,
  countRecords,
  bulkPutRecords,
  getRecordByKey,
  putRecord,
  clearStore
} from "./db";
import { projectsData } from "../data/projectsData";
import { certificatesData } from "../data/certificatesData";
import { downloadsData } from "../data/downloadsData";
import { aboutData } from "../data/aboutData";
import { defaultSettings } from "../data/settingsData";

export const SETTINGS_KEYS = {
  PORTFOLIO: "portfolio_settings",
  ABOUT: "about_content",
  INITIALIZED: "db_seeded_v3"
};

let seedPromise = null;

export function resetSeedCache() {
  seedPromise = null;
}

/**
 * Seeds or upgrades initial portfolio data in IndexedDB.
 * Preserves visitor messages across seed upgrades.
 */
export async function ensureDatabaseSeeded() {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    await openDatabase();

    const initializedFlag = await getRecordByKey(STORE_NAMES.SETTINGS, SETTINGS_KEYS.INITIALIZED);

    const [downloadCount, portfolioSettings, aboutContent] = await Promise.all([
      countRecords(STORE_NAMES.DOWNLOADS),
      getRecordByKey(STORE_NAMES.SETTINGS, SETTINGS_KEYS.PORTFOLIO),
      getRecordByKey(STORE_NAMES.SETTINGS, SETTINGS_KEYS.ABOUT)
    ]);

    if (!initializedFlag) {
      await bulkPutRecords(STORE_NAMES.PROJECTS, projectsData, true);
      await bulkPutRecords(STORE_NAMES.CERTIFICATES, certificatesData, true);

      if (downloadCount === 0) {
        await bulkPutRecords(STORE_NAMES.DOWNLOADS, downloadsData);
      }

      await putRecord(STORE_NAMES.SETTINGS, {
        key: SETTINGS_KEYS.PORTFOLIO,
        value: defaultSettings
      });

      await putRecord(STORE_NAMES.SETTINGS, {
        key: SETTINGS_KEYS.ABOUT,
        value: aboutData
      });

      await putRecord(STORE_NAMES.SETTINGS, {
        key: SETTINGS_KEYS.INITIALIZED,
        value: { seededAt: new Date().toISOString(), version: 2 }
      });
    } else {
      if (!portfolioSettings) {
        await putRecord(STORE_NAMES.SETTINGS, {
          key: SETTINGS_KEYS.PORTFOLIO,
          value: defaultSettings
        });
      }
      if (!aboutContent) {
        await putRecord(STORE_NAMES.SETTINGS, {
          key: SETTINGS_KEYS.ABOUT,
          value: aboutData
        });
      }
    }
  })();

  try {
    await seedPromise;
  } catch (err) {
    seedPromise = null;
    throw err;
  }
}

/**
 * Resets portfolio content (projects, certificates, downloads, settings) back to factory seed defaults.
 * Preserves messages unless includeMessages is true.
 */
export async function resetToDefaultSeed({ includeMessages = false } = {}) {
  seedPromise = null;
  await openDatabase();
  await Promise.all([
    bulkPutRecords(STORE_NAMES.PROJECTS, projectsData, true),
    bulkPutRecords(STORE_NAMES.CERTIFICATES, certificatesData, true),
    bulkPutRecords(STORE_NAMES.DOWNLOADS, downloadsData, true),
    putRecord(STORE_NAMES.SETTINGS, {
      key: SETTINGS_KEYS.PORTFOLIO,
      value: defaultSettings
    }),
    putRecord(STORE_NAMES.SETTINGS, {
      key: SETTINGS_KEYS.ABOUT,
      value: aboutData
    }),
    putRecord(STORE_NAMES.SETTINGS, {
      key: SETTINGS_KEYS.INITIALIZED,
      value: { seededAt: new Date().toISOString(), version: 2 }
    }),
    includeMessages ? clearStore(STORE_NAMES.MESSAGES) : Promise.resolve()
  ]);
}
