export const DB_NAME = "manufolioDB";
export const DB_VERSION = 2;

export const STORE_NAMES = {
  MESSAGES: "messages",
  PROJECTS: "projects",
  CERTIFICATES: "certificates",
  DOWNLOADS: "downloads",
  RESUME_VERSIONS: "resume_versions",
  EDUCATION: "education",
  PRESENTATIONS: "presentations",
  EXTERNAL_LINKS: "external_links",
  SETTINGS: "settings",
  FILES: "files"
};

export const STORE_SCHEMAS = {
  [STORE_NAMES.MESSAGES]: {
    keyPath: "id",
    autoIncrement: true,
    indexes: [
      { name: "createdAt", keyPath: "createdAt", options: { unique: false } },
      { name: "isRead", keyPath: "isRead", options: { unique: false } },
      { name: "email", keyPath: "email", options: { unique: false } },
      { name: "externalMessageId", keyPath: "externalMessageId", options: { unique: false } }
    ]
  },
  [STORE_NAMES.PROJECTS]: {
    keyPath: "id",
    autoIncrement: false,
    indexes: [
      { name: "title", keyPath: "title", options: { unique: false } },
      { name: "category", keyPath: "category", options: { unique: false } }
    ]
  },
  [STORE_NAMES.CERTIFICATES]: {
    keyPath: "id",
    autoIncrement: false,
    indexes: [
      { name: "title", keyPath: "title", options: { unique: false } },
      { name: "category", keyPath: "category", options: { unique: false } }
    ]
  },
  [STORE_NAMES.DOWNLOADS]: {
    keyPath: "id",
    autoIncrement: false,
    indexes: [
      { name: "title", keyPath: "title", options: { unique: false } },
      { name: "category", keyPath: "category", options: { unique: false } }
    ]
  },
  [STORE_NAMES.RESUME_VERSIONS]: {
    keyPath: "id",
    autoIncrement: false,
    indexes: [
      { name: "isActive", keyPath: "isActive", options: { unique: false } },
      { name: "uploadedAt", keyPath: "uploadedAt", options: { unique: false } }
    ]
  },
  [STORE_NAMES.EDUCATION]: {
    keyPath: "id",
    autoIncrement: false,
    indexes: [
      { name: "displayOrder", keyPath: "displayOrder", options: { unique: false } }
    ]
  },
  [STORE_NAMES.PRESENTATIONS]: {
    keyPath: "id",
    autoIncrement: false,
    indexes: [
      { name: "relatedProjectId", keyPath: "relatedProjectId", options: { unique: false } },
      { name: "displayOrder", keyPath: "displayOrder", options: { unique: false } }
    ]
  },
  [STORE_NAMES.EXTERNAL_LINKS]: {
    keyPath: "id",
    autoIncrement: false,
    indexes: [
      { name: "category", keyPath: "category", options: { unique: false } },
      { name: "displayOrder", keyPath: "displayOrder", options: { unique: false } }
    ]
  },
  [STORE_NAMES.SETTINGS]: {
    keyPath: "key",
    autoIncrement: false,
    indexes: []
  },
  [STORE_NAMES.FILES]: {
    keyPath: "id",
    autoIncrement: false,
    indexes: [
      { name: "createdAt", keyPath: "createdAt", options: { unique: false } }
    ]
  }
};
