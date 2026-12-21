import type { LessonRecord } from "./lessons.ts";
import type { SubtitleCue } from "../../lib/media/subtitles.ts";
import { parseYouTubeUrl } from "../../lib/media/source.ts";

/** A portable transcript, not a media backup. Saved study answers are exported
 * by dataTransfer, so preserve lesson/cue identities instead of regenerating them. */
export type PortableLesson = { lesson: LessonRecord; cues: SubtitleCue[] };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
function safeId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,200}$/.test(value);
}
function timestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}
function safeUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch { return false; }
}

export function parsePortableLessons(value: unknown): PortableLesson[] {
  if (!Array.isArray(value)) throw new Error("Invalid transcript backup.");
  const lessonIds = new Set<string>();
  return value.map((entry): PortableLesson => {
    if (!record(entry) || !record(entry.lesson) || !Array.isArray(entry.cues) || !entry.cues.length) {
      throw new Error("Invalid transcript backup entry.");
    }
    const l = entry.lesson;
    if (!safeId(l.id) || lessonIds.has(l.id) || !nonempty(l.title) || !nonempty(l.source) ||
      (l.sourceType !== "local" && l.sourceType !== "youtube") ||
      !nonempty(l.language) || !timestamp(l.createdAt) ||
      (l.lastOpenedAt !== undefined && !timestamp(l.lastOpenedAt)) ||
      (l.sourceLanguage !== undefined && !nonempty(l.sourceLanguage)) ||
      (l.targetLanguage !== undefined && !nonempty(l.targetLanguage)) ||
      (l.sourceUrl !== undefined && !safeUrl(l.sourceUrl)) ||
      (l.sourceType === "youtube" && (!safeUrl(l.sourceUrl) || !parseYouTubeUrl(l.sourceUrl))) ||
      (l.captionSourceUrl !== undefined && !safeUrl(l.captionSourceUrl)) ||
      (l.generatedFromAudio !== undefined && typeof l.generatedFromAudio !== "boolean") ||
      (l.localPlaybackOnly !== undefined && typeof l.localPlaybackOnly !== "boolean") ||
      (l.sourceType === "youtube" && l.localPlaybackOnly !== true && entry.cues.some(cue => record(cue) && cue.origin === "local-asr"))) {
      throw new Error("Invalid or duplicate lesson metadata in transcript backup.");
    }
    lessonIds.add(l.id);
    const overview = l.overview;
    if (overview !== undefined && (!record(overview) || !Array.isArray(overview.keywords) ||
      !overview.keywords.every(nonempty) || typeof overview.excerpt !== "string")) {
      throw new Error("Invalid lesson overview in transcript backup.");
    }
    const cueIds = new Set<string>();
    const cues = entry.cues.map((c): SubtitleCue => {
      if (!record(c) || !safeId(c.id) || cueIds.has(c.id) ||
        typeof c.cueIndex !== "number" || !Number.isSafeInteger(c.cueIndex) || c.cueIndex < 0 ||
        typeof c.startMs !== "number" || !Number.isSafeInteger(c.startMs) || c.startMs < 0 ||
        typeof c.endMs !== "number" || !Number.isSafeInteger(c.endMs) || c.endMs <= c.startMs ||
        !nonempty(c.text) || typeof c.normalizedText !== "string" ||
        c.normalizedText !== c.text.replace(/\s+/g, " ").trim() ||
        (c.origin !== undefined && c.origin !== "local-asr" && c.origin !== "pasted-start")) {
        throw new Error("Invalid or duplicate subtitle cue in transcript backup.");
      }
      cueIds.add(c.id);
      return { id: c.id, cueIndex: c.cueIndex, startMs: c.startMs, endMs: c.endMs,
        text: c.text, normalizedText: c.normalizedText, ...(c.origin ? { origin: c.origin } : {}) };
    });
    const lesson: LessonRecord = {
      id: l.id, title: l.title, source: l.source, sourceType: l.sourceType,
      language: l.language, createdAt: l.createdAt,
      ...(typeof l.sourceUrl === "string" ? { sourceUrl: l.sourceUrl } : {}),
      ...(typeof l.captionSourceUrl === "string" ? { captionSourceUrl: l.captionSourceUrl } : {}),
      ...(typeof l.sourceLanguage === "string" ? { sourceLanguage: l.sourceLanguage } : {}),
      ...(typeof l.targetLanguage === "string" ? { targetLanguage: l.targetLanguage } : {}),
      ...(typeof l.lastOpenedAt === "string" ? { lastOpenedAt: l.lastOpenedAt } : {}),
      ...(typeof l.generatedFromAudio === "boolean" ? { generatedFromAudio: l.generatedFromAudio } : {}),
      ...(typeof l.localPlaybackOnly === "boolean" ? { localPlaybackOnly: l.localPlaybackOnly } : {}),
      ...(record(overview) ? { overview: { keywords: overview.keywords as string[], excerpt: overview.excerpt as string } } : {}),
    };
    return { lesson, cues };
  });
}

/** Never overwrite an existing lesson or its media runtime, even on repeat import. */
export function planTranscriptRestore(existing: readonly LessonRecord[], incoming: readonly PortableLesson[]) {
  const occupied = new Set(existing.map(lesson => lesson.id));
  const added: PortableLesson[] = [];
  const skipped: string[] = [];
  for (const entry of incoming) {
    if (occupied.has(entry.lesson.id)) { skipped.push(entry.lesson.id); continue; }
    occupied.add(entry.lesson.id);
    added.push(entry);
  }
  return { added, skipped };
}
