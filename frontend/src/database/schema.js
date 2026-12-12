export const DB_NAME = "manufolioDB";
export const DB_VERSION = 1;

export const STORE_NAMES = {
  MESSAGES: "messages",
  PROJECTS: "projects",
  CERTIFICATES: "certificates",
  DOWNLOADS: "downloads",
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
      { name: "email", keyPath: "email", options: { unique: false } }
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
