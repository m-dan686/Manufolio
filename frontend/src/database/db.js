import { DB_NAME, DB_VERSION } from "./schema";
import { runMigrations } from "./migrations";

let dbPromise = null;

/**
 * Checks whether IndexedDB is available in the current browser context.
 * @returns {boolean}
 */
export function isIndexedDBSupported() {
  return typeof indexedDB !== "undefined";
}

/**
 * Opens and caches the IndexedDB connection for manufolioDB.
 * @returns {Promise<IDBDatabase>}
 */
export function openDatabase() {
  if (!isIndexedDBSupported()) {
    return Promise.reject(new Error("IndexedDB is not available in this browser environment."));
  }

  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      const transaction = event.target.transaction;
      runMigrations(db, transaction);
    };

    request.onsuccess = (event) => {
      const db = event.target.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = (event) => {
      dbPromise = null;
      reject(event.target.error || new Error("Failed to open IndexedDB."));
    };

    request.onblocked = () => {
      console.warn("[DB] IndexedDB upgrade blocked by another open tab.");
    };
  });

  return dbPromise;
}

/**
 * Closes and resets the cached database connection (useful for tests & reset).
 */
export async function resetDatabaseConnection() {
  const current = dbPromise;
  dbPromise = null;
  if (!current) return;
  try {
    const db = await current;
    db.close();
  } catch {
    // Ignore errors when closing an errored connection
  }
}

/**
 * Executes an IndexedDB request inside a transaction.
 * Automatically recovers if the cached connection was closed externally.
 * @template T
 * @param {string} storeName
 * @param {"readonly"|"readwrite"} mode
 * @param {(store: IDBObjectStore) => IDBRequest<T>} operation
 * @returns {Promise<T>}
 */
export async function withStore(storeName, mode, operation) {
  let db = await openDatabase();
  let tx;
  try {
    tx = db.transaction(storeName, mode);
  } catch (err) {
    if (err?.name === "InvalidStateError") {
      dbPromise = null;
      db = await openDatabase();
      tx = db.transaction(storeName, mode);
    } else {
      throw err;
    }
  }

  return new Promise((resolve, reject) => {
    const store = tx.objectStore(storeName);

    let result;
    let settled = false;

    try {
      const request = operation(store);
      if (request && typeof request === "object" && "onsuccess" in request) {
        request.onsuccess = () => {
          result = request.result;
        };
        request.onerror = () => {
          if (!settled) {
            settled = true;
            reject(request.error || new Error(`IndexedDB request failed on ${storeName}`));
          }
        };
      }
    } catch (err) {
      settled = true;
      reject(err);
      return;
    }

    tx.oncomplete = () => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };

    tx.onerror = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || new Error(`IndexedDB transaction failed on ${storeName}`));
      }
    };

    tx.onabort = () => {
      if (!settled) {
        settled = true;
        reject(tx.error || new Error(`IndexedDB transaction aborted on ${storeName}`));
      }
    };
  });
}

export const getAllRecords = (storeName) =>
  withStore(storeName, "readonly", (store) => store.getAll());

export const getRecordByKey = (storeName, key) =>
  withStore(storeName, "readonly", (store) => store.get(key));

export const putRecord = (storeName, record) =>
  withStore(storeName, "readwrite", (store) => store.put(record));

export const addRecord = (storeName, record) =>
  withStore(storeName, "readwrite", (store) => store.add(record));

export const deleteRecord = (storeName, key) =>
  withStore(storeName, "readwrite", (store) => store.delete(key));

export const clearStore = (storeName) =>
  withStore(storeName, "readwrite", (store) => store.clear());

export const countRecords = (storeName) =>
  withStore(storeName, "readonly", (store) => store.count());

/**
 * Atomically writes an array of records to a store (optionally clearing first).
 * @param {string} storeName
 * @param {Array<object>} records
 * @param {boolean} replaceAll
 */
export async function bulkPutRecords(storeName, records, replaceAll = false) {
  let db = await openDatabase();
  let tx;
  try {
    tx = db.transaction(storeName, "readwrite");
  } catch (err) {
    if (err?.name === "InvalidStateError") {
      dbPromise = null;
      db = await openDatabase();
      tx = db.transaction(storeName, "readwrite");
    } else {
      throw err;
    }
  }

  return new Promise((resolve, reject) => {
    const store = tx.objectStore(storeName);

    if (replaceAll) {
      store.clear();
    }

    for (const item of records) {
      store.put(item);
    }

    tx.oncomplete = () => resolve(records.length);
    tx.onerror = () => reject(tx.error || new Error(`Bulk write failed on ${storeName}`));
    tx.onabort = () => reject(tx.error || new Error(`Bulk write aborted on ${storeName}`));
  });
}
