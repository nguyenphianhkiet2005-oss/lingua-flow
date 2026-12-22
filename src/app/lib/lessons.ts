import type { LocalVideoSource } from "../../lib/media/source";
import type { SubtitleCue } from "../../lib/media/subtitles";
import type { JoinedModelAnswer } from "../../lib/media/caption-study";
import type { LessonOverview } from "../../lib/media/lesson-overview";
import { getStoreRecord, putStoreRecord } from "../../lib/storage/indexedDb";
import { encodeRuntimeMediaBytes, restoreRuntimeMediaBlob, RUNTIME_MEDIA_BYTES_LIMIT, type RuntimeMediaStorage } from "./runtimeMediaStorage";

export type LessonRecord = {
  id: string;
  title: string;
  source: string;
  sourceType: "sample" | "youtube" | "local";
  sourceUrl?: string;
  captionSourceUrl?: string;
  generatedFromAudio?: boolean;
  /** Associated YouTube URL is reference only; transcript timing belongs to the local file. */
  localPlaybackOnly?: boolean;
  overview?: LessonOverview;
  language: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  createdAt: string;
  lastOpenedAt?: string;
};

export type LessonRuntime = {
  localVideo?: LocalVideoSource;
  cues?: SubtitleCue[];
  translatedCues?: Record<string, string>;
  joinedTranslations?: Record<string, JoinedModelAnswer>;
};

export const LESSONS_STORAGE_KEY = "linguaflow:lessons";

export const initialLessons: LessonRecord[] = [
  {
    id: "consistency",
    title: "The Power of Consistency",
    source: "LinguaFlow Demo",
    sourceType: "sample",
    language: "English",
    createdAt: "2026-12-01T09:00:00.000Z",
    lastOpenedAt: "2026-12-12T09:00:00.000Z",
  },
];

const runtimeLessons = new Map<string, LessonRuntime>();
const detachedMediaLimit = RUNTIME_MEDIA_BYTES_LIMIT;

export function readLessons(): LessonRecord[] {
  if (typeof window === "undefined") return initialLessons;
  try {
    const raw = window.localStorage.getItem(LESSONS_STORAGE_KEY);
    if (!raw) return initialLessons;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed as LessonRecord[] : initialLessons;
  } catch {
    return initialLessons;
  }
}

export function writeLessons(lessons: LessonRecord[]): void {
  window.localStorage.setItem(LESSONS_STORAGE_KEY, JSON.stringify(lessons));
}

export function registerLessonRuntime(id: string, runtime: LessonRuntime): void {
  cacheLessonRuntime(id, runtime);
  void persistLessonRuntime(id, runtime, false).catch(() => undefined);
}

/** Refresh only the transient object URL when reopening an existing lesson. */
export function cacheLessonRuntime(id: string, runtime: LessonRuntime): void {
  runtimeLessons.set(id, runtime);
}

/** Snapshot small picker-backed files before clearing the picker or navigating.
 * Keep large files as Blobs rather than allocating an unbounded memory copy. */
export async function persistNewLocalLesson(lesson: LessonRecord, file: File): Promise<void> {
  const readIndex = (): LessonRecord[] => {
    const raw = window.localStorage.getItem(LESSONS_STORAGE_KEY);
    if (raw === null) return initialLessons;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("Invalid lesson index.");
    return parsed as LessonRecord[];
  };
  let phase = "check-index";
  let objectUrl: string | undefined;
  try {
    if (readIndex().some(item => item.id === lesson.id) || await getStoreRecord("media_assets", `lesson-runtime:${lesson.id}`)) {
      throw new Error("Lesson ID already exists.");
    }
    phase = "read-file";
    const blob = file.size <= detachedMediaLimit ? new Blob([await file.arrayBuffer()], { type: file.type }) : file;
    objectUrl = URL.createObjectURL(blob);
    const localVideo = { fileName: file.name, blob, objectUrl };
    phase = "persist-media";
    await persistLessonRuntime(lesson.id, { localVideo }, false);
    // Read the latest index after the asynchronous write. If indexing fails,
    // leave the unreferenced record intact; do not delete or overwrite existing data.
    phase = "publish-index";
    const current = readIndex();
    if (current.some(item => item.id === lesson.id)) throw new Error("Lesson ID already exists.");
    writeLessons([lesson, ...current]);
    cacheLessonRuntime(lesson.id, { localVideo });
    window.dispatchEvent(new Event("linguaflow:storage"));
  } catch (error) {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    // Diagnostic only: never include file names, lesson data or error messages.
    console.warn("Local media import failure", phase, error instanceof Error ? error.name : "UnknownError");
    throw error;
  }
}

/** Wait for IndexedDB transaction completion when an import must survive reload. */
export async function persistLessonRuntime(id: string, runtime: LessonRuntime, updateMemory = true): Promise<void> {
  const record = {
    id: `lesson-runtime:${id}`,
    lessonId: id,
    kind: "lesson-runtime",
    fileName: runtime.localVideo?.fileName,
    blob: runtime.localVideo?.blob,
    cues: runtime.cues,
    translatedCues: runtime.translatedCues,
    joinedTranslations: runtime.joinedTranslations,
    updatedAt: new Date().toISOString(),
  };
  try {
    await putStoreRecord("media_assets", record);
  } catch (error) {
    // The WebKit CI retry failed at persist-media even after detaching the Blob.
    // Use a bounded ArrayBuffer representation on the second transaction so it
    // cannot depend on IndexedDB Blob backing files. Old Blob records still read.
    const blob = record.blob;
    if (!blob || blob.size > detachedMediaLimit) throw error;
    const bytes = await encodeRuntimeMediaBytes(blob);
    await putStoreRecord("media_assets", { ...record, blob: undefined, ...bytes });
  }
  if (updateMemory) runtimeLessons.set(id, runtime);
}

export function getLessonRuntime(id: string): LessonRuntime | undefined {
  return runtimeLessons.get(id);
}

export async function hydrateLessonRuntime(id: string): Promise<LessonRuntime | undefined> {
  const stored = await getStoreRecord<{
    id: string;
    fileName?: string;
    cues?: SubtitleCue[];
    translatedCues?: Record<string, string>;
    joinedTranslations?: Record<string, JoinedModelAnswer>;
  } & RuntimeMediaStorage>("media_assets", `lesson-runtime:${id}`);
  if (!stored) return runtimeLessons.get(id);
  const blob = restoreRuntimeMediaBlob(stored);
  const runtime: LessonRuntime = {
    cues: stored.cues,
    translatedCues: stored.translatedCues,
    joinedTranslations: stored.joinedTranslations,
    localVideo: blob && stored.fileName ? { fileName: stored.fileName, blob, objectUrl: URL.createObjectURL(blob) } : undefined,
  };
  runtimeLessons.set(id, runtime);
  return runtime;
}
