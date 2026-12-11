import { getPublishedLessons, validateLessonForPublication, type PublicationGateResult } from "./copyright-guard.ts";
import type { Lesson } from "./types.ts";

export interface ContentRegistryEntry {
  lesson: Lesson;
  gate: PublicationGateResult;
  updatedAt: string;
}

export function createContentRegistry(drafts: readonly Lesson[] = []): ContentRegistryEntry[] {
  return drafts.map((lesson) => ({ lesson, gate: validateLessonForPublication(lesson), updatedAt: new Date().toISOString() }));
}

export function getPublishedCatalog(entries: readonly ContentRegistryEntry[]): Lesson[] {
  return getPublishedLessons(entries.filter((entry) => entry.gate.publishable).map((entry) => entry.lesson));
}

export function publishReviewedLesson(lesson: Lesson): ContentRegistryEntry {
  const gate = validateLessonForPublication(lesson);
  if (!gate.publishable) throw new Error(`Lesson ${lesson.id} cannot be published: ${gate.errors.join(" ")}`);
  return { lesson, gate, updatedAt: new Date().toISOString() };
}
