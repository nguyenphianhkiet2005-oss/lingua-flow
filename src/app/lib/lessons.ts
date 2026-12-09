import type { LocalVideoSource } from "../../lib/media/source";
import type { SubtitleCue } from "../../lib/media/subtitles";

export type LessonRecord = {
  id: string;
  title: string;
  source: string;
  sourceType: "sample" | "youtube" | "local";
  sourceUrl?: string;
  language: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  createdAt: string;
  lastOpenedAt?: string;
};

export type LessonRuntime = {
  localVideo?: LocalVideoSource;
  cues?: SubtitleCue[];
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
}

export function getLessonRuntime(id: string): LessonRuntime | undefined {
  return runtimeLessons.get(id);
}
