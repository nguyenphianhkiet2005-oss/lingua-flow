export const LINGUAFLOW_DB_NAME = "linguaflow";
export const LINGUAFLOW_DB_VERSION = 2;

export const OBJECT_STORES = [
  "videos", "transcripts", "transcript_cues", "video_analyses", "video_segments",
  "media_assets", "analysis_jobs", "analysis_results", "sentence_analyses",
  "ai_cache", "ai_usage", "vocabulary", "saved_sentences", "learning_sessions",
  "learning_progress", "review_items", "user_preferences", "migration_journal",
  "language_packs",
] as const;

export type ObjectStoreName = (typeof OBJECT_STORES)[number];

export type StorageRecord = {
  id: string;
  schemaVersion?: number;
  ownerScope?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
};

const indexDefinitions: Record<ObjectStoreName, readonly string[]> = {
  videos: ["ownerScope", "sourceType", "contentHash", "updatedAt", "status"],
  transcripts: ["videoId", "sourceHash", "updatedAt"],
  transcript_cues: ["transcriptId", "videoId", "startMs"],
  video_analyses: ["videoId", "contextHash", "status", "providerVersion", "updatedAt"],
  video_segments: ["videoId", "videoAnalysisId", "startMs"],
  media_assets: ["videoId", "ownerScope", "contentHash", "expiresAt"],
  analysis_jobs: ["videoId", "ownerScope", "status", "requestedAt"],
  analysis_results: ["videoId", "cueId", "operation", "inputHash", "providerVersion"],
  sentence_analyses: ["videoId", "cueId", "sentenceHash", "contextHash"],
  ai_cache: ["cacheKey", "ownerScope", "scope", "expiresAt"],
  ai_usage: ["ownerScope", "requestedAt", "operation"],
  vocabulary: ["ownerScope", "normalizedTerm", "sourceLanguage", "updatedAt", "sourceVideoId", "learnedAt"],
  saved_sentences: ["ownerScope", "videoId", "cueId", "savedAt"],
  learning_sessions: ["ownerScope", "videoId", "startedAt", "mode"],
  learning_progress: ["ownerScope", "videoId", "lastWatchedAt"],
  review_items: ["ownerScope", "dueAt", "itemType", "vocabularyId", "sentenceId"],
  user_preferences: ["ownerScope"],
  migration_journal: ["status", "fromVersion", "toVersion", "updatedAt"],
  language_packs: ["packId", "status", "updatedAt"],
};

export function isIndexedDbAvailable(): boolean {
  return typeof window !== "undefined" && "indexedDB" in window;
}

export function openLinguaFlowDatabase(): Promise<IDBDatabase> {
  if (!isIndexedDbAvailable()) return Promise.reject(new Error("IndexedDB is unavailable in this browser."));
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(LINGUAFLOW_DB_NAME, LINGUAFLOW_DB_VERSION);
    request.onerror = () => reject(request.error ?? new Error("Unable to open LinguaFlow storage."));
    request.onupgradeneeded = () => {
      const database = request.result;
      for (const storeName of OBJECT_STORES) {
        const store = database.objectStoreNames.contains(storeName)
          ? request.transaction?.objectStore(storeName)
          : database.createObjectStore(storeName, { keyPath: "id" });
        if (!store) continue;
        for (const indexName of indexDefinitions[storeName]) {
          if (!store.indexNames.contains(indexName)) store.createIndex(indexName, indexName, { unique: false });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

export async function readStoreRecords<T extends StorageRecord>(storeName: ObjectStoreName): Promise<T[]> {
  const database = await openLinguaFlowDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readonly");
    const request = transaction.objectStore(storeName).getAll();
    request.onerror = () => reject(request.error ?? new Error("Unable to read " + storeName + "."));
    request.onsuccess = () => resolve(request.result as T[]);
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => reject(transaction.error ?? new Error("Unable to read " + storeName + "."));
  });
}

export async function writeStoreRecords<T extends StorageRecord>(
  storeName: ObjectStoreName,
  records: readonly T[],
): Promise<void> {
  const database = await openLinguaFlowDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readwrite");
    const store = transaction.objectStore(storeName);
    store.clear();
    for (const record of records) store.put(record);
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error("Unable to write " + storeName + ".")); };
    transaction.onabort = () => { database.close(); reject(transaction.error ?? new Error("Unable to write " + storeName + ".")); };
  });
}

export async function putStoreRecord<T extends StorageRecord>(
  storeName: ObjectStoreName,
  record: T,
): Promise<void> {
  const database = await openLinguaFlowDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readwrite");
    let requestError: unknown;
    transaction.oncomplete = () => {
      database.close();
      if (requestError) reject(requestError);
      else resolve();
    };
    transaction.onabort = () => { database.close(); reject(requestError ?? transaction.error ?? new DOMException("Storage transaction aborted.", "AbortError")); };
    try {
      const request = transaction.objectStore(storeName).put(record);
      request.onerror = () => { requestError = request.error; };
    } catch (error) {
      // A synchronous put failure leaves a live transaction. Abort it and wait
      // for the abort event before letting the caller retry in a new transaction.
      requestError = error;
      try { transaction.abort(); }
      catch { database.close(); reject(error); }
    }
  });
}

export async function getStoreRecord<T extends StorageRecord>(
  storeName: ObjectStoreName,
  id: string,
): Promise<T | undefined> {
  const database = await openLinguaFlowDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readonly");
    const request = transaction.objectStore(storeName).get(id);
    request.onerror = () => reject(request.error ?? new Error("Unable to read " + storeName + "."));
    request.onsuccess = () => resolve(request.result as T | undefined);
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => reject(transaction.error ?? new Error("Unable to read " + storeName + "."));
  });
}

export async function deleteStoreRecord(storeName: ObjectStoreName, id: string): Promise<void> {
  const database = await openLinguaFlowDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).delete(id);
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error("Unable to delete " + storeName + ".")); };
  });
}
