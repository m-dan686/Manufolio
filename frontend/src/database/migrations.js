import { STORE_SCHEMAS } from "./schema";

/**
 * Applies IndexedDB schema creation and upgrades idempotently.
 * @param {IDBDatabase} db
 * @param {IDBTransaction} transaction
 */
export function runMigrations(db, transaction) {
  Object.entries(STORE_SCHEMAS).forEach(([storeName, schema]) => {
    let store;
    if (!db.objectStoreNames.contains(storeName)) {
      store = db.createObjectStore(storeName, {
        keyPath: schema.keyPath,
        autoIncrement: Boolean(schema.autoIncrement)
      });
    } else if (transaction) {
      store = transaction.objectStore(storeName);
    }

    if (store && Array.isArray(schema.indexes)) {
      schema.indexes.forEach((idx) => {
        if (!store.indexNames.contains(idx.name)) {
          store.createIndex(idx.name, idx.keyPath, idx.options || { unique: false });
        }
      });
    }
  });
}
