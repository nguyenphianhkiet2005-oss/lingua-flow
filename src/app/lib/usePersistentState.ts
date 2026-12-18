"use client";

import { useCallback, useEffect, useMemo, useSyncExternalStore, type Dispatch, type SetStateAction } from "react";
import {
  getStoreRecord,
  putStoreRecord,
  readStoreRecords,
  writeStoreRecords,
  type ObjectStoreName,
  type StorageRecord,
} from "@/lib/storage/indexedDb";

const STORAGE_EVENT = "linguaflow:storage";
const SAVED_SENTENCES_KEY = "linguaflow:saved-sentences";
const SAVED_SENTENCES_PENDING = SAVED_SENTENCES_KEY + ":pending";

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

// Keep the synchronous saved-sentence snapshot recoverable if navigation interrupts IndexedDB.
async function mirrorSavedSentences<T>(key: string, value: T, snapshot: string): Promise<void> {
  await persistToIndexedDb(key, value);
  if (key === SAVED_SENTENCES_KEY &&
    window.localStorage.getItem(key) === snapshot &&
    window.localStorage.getItem(SAVED_SENTENCES_PENDING) === "1") {
    window.localStorage.removeItem(SAVED_SENTENCES_PENDING);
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
        const marker = await getStoreRecord("migration_journal", "local-state:" + key);
        const records = await readStoreRecords<StorageRecord>(storeName);
        if (cancelled) return;
        // If a save was interrupted, never replace the latest local edit with an older mirror.
        if (key === SAVED_SENTENCES_KEY) {
          const pending = window.localStorage.getItem(SAVED_SENTENCES_PENDING);
          const snapshot = window.localStorage.getItem(key);
          if (pending !== null && snapshot !== null) {
            await mirrorSavedSentences(key, JSON.parse(snapshot) as T, snapshot);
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
      if (key === SAVED_SENTENCES_KEY) window.localStorage.setItem(SAVED_SENTENCES_PENDING, "1");
      window.dispatchEvent(new Event(STORAGE_EVENT));
      void mirrorSavedSentences(key, nextValue, snapshot).catch((error: unknown) => {
        console.error("Unable to persist LinguaFlow data for " + key + " to IndexedDB.", error);
      });
    } catch (error) {
      console.error(`Unable to save LinguaFlow demo data for "${key}".`, error);
    }
  }, [initialValue, key]);

  return [value, setValue, storedValue !== undefined];
}
