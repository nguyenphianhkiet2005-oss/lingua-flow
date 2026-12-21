import { initialLessons, LESSONS_STORAGE_KEY, readLessons, writeLessons, type LessonRecord } from "./lessons";
import { parsePortableLessons, planTranscriptRestore, type PortableLesson } from "./lessonBackup";
import { getStoreRecord, openLinguaFlowDatabase } from "../../lib/storage/indexedDb";
import type { SubtitleCue } from "../../lib/media/subtitles";

type StoredTranscript = { id: string; cues?: SubtitleCue[] };
const runtimeKey = (id: string) => "lesson-runtime:" + id;

/** Do not hydrate media blobs or include derived translation cache in exports. */
export async function collectPortableLessons(): Promise<PortableLesson[]> {
  const entries: PortableLesson[] = [];
  for (const lesson of readLessons()) {
    if (lesson.sourceType === "sample") continue;
    const runtime = await getStoreRecord<StoredTranscript>("media_assets", runtimeKey(lesson.id));
    if (runtime?.cues?.length) entries.push({ lesson, cues: runtime.cues });
  }
  return parsePortableLessons(entries);
}

// Import must fail rather than treating unreadable/corrupt metadata as an empty library.
function readRestoreLessons(): LessonRecord[] {
  const raw = window.localStorage.getItem(LESSONS_STORAGE_KEY);
  if (raw === null) return initialLessons;
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("Unable to read existing lesson metadata.");
  return parsed as LessonRecord[];
}

// Only a runtime created by the portable import itself with the exact same
// metadata and unchanged cues is eligible for resuming a failed metadata write.
// Ordinary runtimes (including orphaned media) must never be attached or altered.
function matchesPendingRestore(stored: unknown, entry: PortableLesson): boolean {
  if (!stored || typeof stored !== "object") return false;
  const runtime = stored as Record<string, unknown>;
  return runtime.id === runtimeKey(entry.lesson.id) &&
    runtime.lessonId === entry.lesson.id && runtime.kind === "lesson-runtime" &&
    runtime.blob === undefined && runtime.fileName === undefined &&
    runtime.translatedCues === undefined && runtime.joinedTranslations === undefined &&
    JSON.stringify(runtime.portableRestoreLesson) === JSON.stringify(entry.lesson) &&
    JSON.stringify(runtime.cues) === JSON.stringify(entry.cues);
}

/** IndexedDB add, not put, protects existing media even if its metadata is absent. */
async function addTranscript(entry: PortableLesson): Promise<boolean> {
  const db = await openLinguaFlowDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("media_assets", "readwrite");
    const store = tx.objectStore("media_assets");
    let collision = false;
    const existing = store.get(runtimeKey(entry.lesson.id));
    existing.onsuccess = () => {
      if (existing.result !== undefined) { collision = !matchesPendingRestore(existing.result, entry); return; }
      store.add({ id: runtimeKey(entry.lesson.id), lessonId: entry.lesson.id,
        kind: "lesson-runtime", cues: entry.cues, portableRestoreLesson: entry.lesson, updatedAt: new Date().toISOString() });
    };
    tx.oncomplete = () => { db.close(); resolve(!collision); };
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error("Unable to restore transcript storage.")); };
  });
}

export async function restorePortableLessons(incoming: readonly PortableLesson[]) {
  const { added, skipped } = planTranscriptRestore(readRestoreLessons(), parsePortableLessons(incoming));
  let restored = 0;
  for (const entry of added) {
    if (!(await addTranscript(entry))) { skipped.push(entry.lesson.id); continue; }
    const current = readRestoreLessons();
    if (current.some(lesson => lesson.id === entry.lesson.id)) {
      skipped.push(entry.lesson.id);
      continue;
    }
    // Only expose the lesson after its transcript has been durably stored.
    // If localStorage fails, retain the tagged runtime for a matching retry.
    writeLessons([...current, entry.lesson]);
    restored++;
  }
  return { restored, skipped: skipped.length };
}
