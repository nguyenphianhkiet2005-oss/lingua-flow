"use client";

import { useCallback, useEffect, useMemo, useSyncExternalStore, type Dispatch, type SetStateAction } from "react";
import {
  getStoreRecord,
  openLinguaFlowDatabase,
  putStoreRecord,
  readStoreRecords,
  writeStoreRecords,
  type ObjectStoreName,
  type StorageRecord,
} from "@/lib/storage/indexedDb";

const STORAGE_EVENT = "linguaflow:storage";
const recoverableKeys = new Set(["linguaflow:settings", "linguaflow:saved-sentences", "linguaflow:vocabulary", "linguaflow:practice-results"]);
const pendingKey = (key: string) => key + ":pending";

const persistenceBindings: Record<string, ObjectStoreName> = {
  "linguaflow:vocabulary": "vocabulary",
  "linguaflow:settings": "user_preferences",
  "linguaflow:history": "learning_sessions",
  "linguaflow:saved-sentences": "saved_sentences",
  "linguaflow:practice-results": "analysis_results",
};

function storageRecord(value: unknown, index: number): StorageRecord {
  if (typeof value === "object" && value !== null && "id" in value && typeof value.id === "string") {
    return { ...(value as StorageRecord), schemaVersion: 1, updatedAt: new Date().toISOString() };
  }
  return { id: "record-" + index, value, schemaVersion: 1, updatedAt: new Date().toISOString() };
}

function valueFromRecord<T>(record: StorageRecord): T {
  const data = { ...record };
  const value = data.value;
  delete data.schemaVersion;
  delete data.ownerScope;
  delete data.createdAt;
  delete data.updatedAt;
  delete data.value;
  return (value === undefined ? data : value) as T;
}

async function persistToIndexedDb<T>(key: string, value: T): Promise<void> {
  const storeName = persistenceBindings[key];
  if (!storeName) return;
  if (Array.isArray(value)) {
    await writeStoreRecords(storeName, value.map(storageRecord));
  } else {
    await putStoreRecord(storeName, { ...storageRecord(value, 0), id: "current" });
  }
  await putStoreRecord("migration_journal", {
    id: "local-state:" + key,
    fromVersion: 0,
    toVersion: 1,
    status: "complete",
    updatedAt: new Date().toISOString(),
  });
}

// Keep the synchronous notebook snapshot recoverable if navigation interrupts IndexedDB.
async function mirrorNotebook<T>(key: string, value: T, snapshot: string): Promise<void> {
  await persistToIndexedDb(key, value);
  if (recoverableKeys.has(key) &&
    window.localStorage.getItem(key) === snapshot &&
    window.localStorage.getItem(pendingKey(key)) === "1") {
    window.localStorage.removeItem(pendingKey(key));
  }
}


/** Explicit backup replacement: unlike ordinary optimistic edits, importing
 * must wait for both localStorage and the IndexedDB mirror. The mirror writes
 * and migration markers share one transaction; a failed request rolls them all
 * back. If localStorage fails or the mirror aborts, restore only snapshots
 * written by this attempt (never touch lesson/media stores). */
export async function replaceImportedState(entries: ReadonlyArray<readonly [string, unknown]>): Promise<void> {
  const storage = window.localStorage;
  const planned = entries.map(([key, value]) => ({ key, value, snapshot: JSON.stringify(value) }));
  const stores = [...new Set(planned.map(({ key }) => persistenceBindings[key]).filter(Boolean))];
  const written: { key: string; before: string | null; after: string }[] = [];
  const db = await openLinguaFlowDatabase();
  const write = (key: string, after: string) => {
    const before = storage.getItem(key);
    storage.setItem(key, after);
    written.push({ key, before, after });
  };
  let committed = false;
  try {
    for (const { key, snapshot } of planned) {
      if (recoverableKeys.has(key)) write(pendingKey(key), "1");
      write(key, snapshot);
    }
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([...stores, "migration_journal"], "readwrite");
      let synchronousError: unknown;
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(synchronousError ?? tx.error ?? new Error("Unable to save the learning-data mirror."));
      try {
        const journal = tx.objectStore("migration_journal");
        for (const { key, value } of planned) {
          const name = persistenceBindings[key];
          if (!name) continue;
          const store = tx.objectStore(name);
          if (Array.isArray(value)) {
            store.clear();
            value.map(storageRecord).forEach(record => store.put(record));
          } else {
            store.put({ ...storageRecord(value, 0), id: "current" });
          }
          journal.put({ id: "local-state:" + key, fromVersion: 0, toVersion: 1, status: "complete", updatedAt: new Date().toISOString() });
        }
      } catch (error) {
        synchronousError = error;
        tx.abort();
      }
    });
    committed = true;
    // A leftover pending marker is harmless; hydration can retry the same
    // durable snapshot. Do not roll back after the transaction has committed.
    for (const { key, snapshot } of planned) {
      if (recoverableKeys.has(key) && storage.getItem(key) === snapshot) {
        try { storage.removeItem(pendingKey(key)); } catch { /* retry on hydration */ }
      }
    }
  } catch (error) {
    if (committed) throw new Error("Learning data was saved but its recovery status could not be checked.");
    let restored = true;
    for (const { key, before, after } of written.reverse()) {
      try {
        if (storage.getItem(key) !== after) { restored = false; continue; }
        if (before === null) storage.removeItem(key);
        else storage.setItem(key, before);
      } catch { restored = false; }
    }
    throw new Error(restored
      ? "Learning data was not imported. Previous learning data was kept; retry this backup."
      : "Learning data import was interrupted and rollback could not be confirmed. Keep the backup and retry after checking local data.", { cause: error });
  } finally {
    db.close();
    window.dispatchEvent(new Event(STORAGE_EVENT));
  }
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STORAGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STORAGE_EVENT, onStoreChange);
  };
}

export default function usePersistentState<T>(
  key: string,
  initialValue: T,
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const getSnapshot = useCallback(() => {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      console.error(`Unable to read LinguaFlow demo data for "${key}".`, error);
      return null;
    }
  }, [key]);
  const getServerSnapshot = useCallback(() => undefined, []);
  const storedValue = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    const storeName = persistenceBindings[key];
    if (!storeName) return;
    let cancelled = false;
    void (async () => {
      try {
        const initialSnapshot = window.localStorage.getItem(key);
        const marker = await getStoreRecord("migration_journal", "local-state:" + key);
        const records = await readStoreRecords<StorageRecord>(storeName);
        // An edit made while the asynchronous mirror read was pending wins.
        if (cancelled || window.localStorage.getItem(key) !== initialSnapshot) return;
        // If a save was interrupted, never replace the latest local edit with an older mirror.
        if (recoverableKeys.has(key)) {
          const pending = window.localStorage.getItem(pendingKey(key));
          const snapshot = window.localStorage.getItem(key);
          if (pending !== null && snapshot !== null) {
            await mirrorNotebook(key, JSON.parse(snapshot) as T, snapshot);
            return;
          }
        }
        if (marker || records.length > 0 || window.localStorage.getItem(key) === null) {
          const nextValue = Array.isArray(initialValue)
            ? records.map((record) => valueFromRecord<unknown>(record)) as T
            : records[0] ? valueFromRecord<T>(records[0]) : initialValue;
          window.localStorage.setItem(key, JSON.stringify(nextValue));
          window.dispatchEvent(new Event(STORAGE_EVENT));
        } else {
          const legacyValue = window.localStorage.getItem(key);
          const nextValue = legacyValue === null ? initialValue : JSON.parse(legacyValue) as T;
          await persistToIndexedDb(key, nextValue);
        }
      } catch (error) {
        console.error("Unable to hydrate LinguaFlow data from IndexedDB.", error);
      }
    })();
    return () => { cancelled = true; };
  }, [initialValue, key]);
  const value = useMemo(() => {
    if (storedValue == null) return initialValue;
    try {
      const parsed = JSON.parse(storedValue) as T;
      if (
        typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) &&
        typeof initialValue === "object" && initialValue !== null && !Array.isArray(initialValue)
      ) {
        return { ...initialValue, ...parsed } as T;
      }
      return parsed;
    } catch (error) {
      console.error(`Unable to load LinguaFlow demo data for "${key}".`, error);
      return initialValue;
    }
  }, [initialValue, key, storedValue]);

  const setValue = useCallback<Dispatch<SetStateAction<T>>>((action) => {
    try {
      const currentRaw = window.localStorage.getItem(key);
      let currentValue = initialValue;
      if (currentRaw !== null) {
        try {
          const parsed = JSON.parse(currentRaw) as T;
          if (
            typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) &&
            typeof initialValue === "object" && initialValue !== null && !Array.isArray(initialValue)
          ) {
            currentValue = { ...initialValue, ...parsed } as T;
          } else {
            currentValue = parsed;
          }
        } catch (error) {
          console.error(`Unable to parse LinguaFlow demo data for "${key}" before updating it.`, error);
        }
      }
      const nextValue = typeof action === "function"
        ? (action as (previous: T) => T)(currentValue)
        : action;
      const snapshot = JSON.stringify(nextValue);
      window.localStorage.setItem(key, snapshot);
      if (recoverableKeys.has(key)) window.localStorage.setItem(pendingKey(key), "1");
      window.dispatchEvent(new Event(STORAGE_EVENT));
      void mirrorNotebook(key, nextValue, snapshot).catch((error: unknown) => {
        console.error("Unable to persist LinguaFlow data for " + key + " to IndexedDB.", error);
      });
    } catch (error) {
      console.error(`Unable to save LinguaFlow demo data for "${key}".`, error);
    }
  }, [initialValue, key]);

  return [value, setValue, storedValue !== undefined];
}
