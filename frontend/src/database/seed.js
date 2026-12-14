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
  INITIALIZED: "db_seeded_v4"
};

const SEED_RESUMES = [
  {
    id: "resume-v1",
    title: "Manu Anandan G — Resume",
    fileName: "Manu Anandan G - Resume.pdf",
    filePath: "files/Manu Anandan G - Resume.pdf",
    fileUrl: "files/Manu Anandan G - Resume.pdf",
    fileType: "application/pdf",
    fileSize: 0,
    version: "v1.0",
    isActive: true,
    uploadedAt: "2026-03-01T00:00:00.000Z"
  }
];

const SEED_EDUCATION = (aboutData.educationData || []).map((edu, idx) => ({
  id: `edu-${idx + 1}`,
  num: edu.num || String(idx + 1).padStart(2, "0"),
  institution: edu.institution,
  degree: edu.degree,
  department: idx === 0 ? "Information Technology" : "Computer Science / STEM",
  academicYear: idx === 0 ? "Third Year (2024 – Present)" : "Higher Secondary",
  startDate: idx === 0 ? "2024" : "2022",
  endDate: idx === 0 ? "Present" : "2024",
  currentStatus: idx === 0 ? "Pursuing (Third Year)" : "Completed",
  cgpa: idx === 0 ? "8.70 / 10.00" : "Class 12: 86% | Class 10: 91%",
  metrics: edu.metrics,
  achievements: edu.highlight,
  description: edu.highlight,
  displayOrder: idx + 1,
  isPublished: true
}));

const SEED_LINKS = [
  ...(defaultSettings.socialLinks || []).map((s, idx) => ({
    id: `social-${idx + 1}`,
    title: s.name,
    url: s.url,
    description: `${s.name} profile`,
    category: s.name.includes("GitHub")
      ? "GitHub repositories"
      : s.name.includes("LinkedIn")
      ? "LinkedIn"
      : "Personal website",
    relatedProjectId: "",
    displayOrder: idx + 1,
    isPublished: true
  })),
  ...projectsData.map((p, idx) => ({
    id: `repo-${p.id}`,
    title: `${p.title} Repository`,
    url: p.githubUrl,
    description: p.description,
    category: "GitHub repositories",
    relatedProjectId: p.id,
    displayOrder: 10 + idx,
    isPublished: true
  }))
];

let seedPromise = null;

export function resetSeedCache() {
  seedPromise = null;
}

/**
 * Seeds or upgrades portfolio stores in IndexedDB cleanly without deleting visitor messages.
 */
export async function ensureDatabaseSeeded() {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    await openDatabase();

    const initializedFlag = await getRecordByKey(STORE_NAMES.SETTINGS, SETTINGS_KEYS.INITIALIZED);

    const [
      projectCount,
      certCount,
      downloadCount,
      resumeCount,
      eduCount,
      linkCount,
      portfolioSettings,
      aboutContent
    ] = await Promise.all([
      countRecords(STORE_NAMES.PROJECTS),
      countRecords(STORE_NAMES.CERTIFICATES),
      countRecords(STORE_NAMES.DOWNLOADS),
      countRecords(STORE_NAMES.RESUME_VERSIONS),
      countRecords(STORE_NAMES.EDUCATION),
      countRecords(STORE_NAMES.EXTERNAL_LINKS),
      getRecordByKey(STORE_NAMES.SETTINGS, SETTINGS_KEYS.PORTFOLIO),
      getRecordByKey(STORE_NAMES.SETTINGS, SETTINGS_KEYS.ABOUT)
    ]);

    if (!initializedFlag) {
      if (projectCount === 0) await bulkPutRecords(STORE_NAMES.PROJECTS, projectsData, true);
      if (certCount === 0) await bulkPutRecords(STORE_NAMES.CERTIFICATES, certificatesData, true);
      if (downloadCount === 0) await bulkPutRecords(STORE_NAMES.DOWNLOADS, downloadsData);
      if (resumeCount === 0) await bulkPutRecords(STORE_NAMES.RESUME_VERSIONS, SEED_RESUMES, true);
      if (eduCount === 0) await bulkPutRecords(STORE_NAMES.EDUCATION, SEED_EDUCATION, true);
      if (linkCount === 0) await bulkPutRecords(STORE_NAMES.EXTERNAL_LINKS, SEED_LINKS, true);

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

      await putRecord(STORE_NAMES.SETTINGS, {
        key: SETTINGS_KEYS.INITIALIZED,
        value: { seededAt: new Date().toISOString(), version: 4 }
      });
    } else {
      if (resumeCount === 0) await bulkPutRecords(STORE_NAMES.RESUME_VERSIONS, SEED_RESUMES, true);
      if (eduCount === 0) await bulkPutRecords(STORE_NAMES.EDUCATION, SEED_EDUCATION, true);
      if (linkCount === 0) await bulkPutRecords(STORE_NAMES.EXTERNAL_LINKS, SEED_LINKS, true);
    }
  })();

  try {
    await seedPromise;
  } catch (err) {
    seedPromise = null;
    throw err;
  }
}

export async function resetToDefaultSeed({ includeMessages = false } = {}) {
  seedPromise = null;
  await openDatabase();
  await Promise.all([
    bulkPutRecords(STORE_NAMES.PROJECTS, projectsData, true),
    bulkPutRecords(STORE_NAMES.CERTIFICATES, certificatesData, true),
    bulkPutRecords(STORE_NAMES.DOWNLOADS, downloadsData, true),
    bulkPutRecords(STORE_NAMES.RESUME_VERSIONS, SEED_RESUMES, true),
    bulkPutRecords(STORE_NAMES.EDUCATION, SEED_EDUCATION, true),
    bulkPutRecords(STORE_NAMES.EXTERNAL_LINKS, SEED_LINKS, true),
    clearStore(STORE_NAMES.PRESENTATIONS),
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
      value: { seededAt: new Date().toISOString(), version: 4 }
    })
  ]);

  if (includeMessages) {
    await clearStore(STORE_NAMES.MESSAGES);
  }
}

export { SEED_RESUMES, SEED_EDUCATION, SEED_LINKS };
