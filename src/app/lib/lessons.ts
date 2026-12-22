import type { LocalVideoSource } from "../../lib/media/source";
import type { SubtitleCue } from "../../lib/media/subtitles";
import type { JoinedModelAnswer } from "../../lib/media/caption-study";
import type { LessonOverview } from "../../lib/media/lesson-overview";
import { getStoreRecord, putStoreRecord } from "../../lib/storage/indexedDb";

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
  runtimeLessons.set(id, runtime);
  void persistLessonRuntime(id, runtime, false).catch(() => undefined);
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
    // WebKit may reject file-backed media in an IndexedDB transaction. Retry only
    // small local files with a detached Blob; never allocate an unbounded buffer.
    const blob = record.blob;
    if (!blob || blob.size > 16 * 1024 * 1024) throw error;
    const detached = new Blob([await blob.arrayBuffer()], { type: blob.type });
    await putStoreRecord("media_assets", { ...record, blob: detached });
  }
  if (updateMemory) runtimeLessons.set(id, runtime);
}

export function getLessonRuntime(id: string): LessonRuntime | undefined {
  return runtimeLessons.get(id);
}

export async function hydrateLessonRuntime(id: string): Promise<LessonRuntime | undefined> {
  const stored = await getStoreRecord<{
    id: string;
    blob?: Blob;
    fileName?: string;
    cues?: SubtitleCue[];
    translatedCues?: Record<string, string>;
    joinedTranslations?: Record<string, JoinedModelAnswer>;
  }>("media_assets", `lesson-runtime:${id}`);
  if (!stored) return runtimeLessons.get(id);
  const runtime: LessonRuntime = {
    cues: stored.cues,
    translatedCues: stored.translatedCues,
    joinedTranslations: stored.joinedTranslations,
    localVideo: stored.blob && stored.fileName ? { fileName: stored.fileName, blob: stored.blob, objectUrl: URL.createObjectURL(stored.blob) } : undefined,
  };
  runtimeLessons.set(id, runtime);
  return runtime;
}
