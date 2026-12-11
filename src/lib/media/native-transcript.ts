import { createStableId } from "../domain/ids.ts";
import type { SubtitleCue } from "./subtitles.ts";

export function parseNativeTranscript(payload: unknown): { cues: SubtitleCue[]; language?: string } {
  const result = payload as { content?: unknown; lang?: unknown } | null;
  if (!Array.isArray(result?.content) || result.content.length > 10000) return { cues: [] };

  const cues: SubtitleCue[] = [];
  for (const item of result.content) {
    if (!item || typeof item.text !== "string" || !Number.isFinite(item.offset) ||
        !Number.isFinite(item.duration) || item.offset < 0 || item.duration <= 0 ||
        item.offset + item.duration > 86400000) continue;
    const text = item.text.trim();
    const startMs = Math.round(item.offset);
    const endMs = Math.round(item.offset + item.duration);
    if (!text || text.length > 4000 || endMs <= startMs) continue;
    cues.push({ id: createStableId("cue"), cueIndex: 0, text, normalizedText: text.replace(/\s+/g, " "), startMs, endMs });
  }
  cues.sort((first, second) => first.startMs - second.startMs);
  cues.forEach((cue, index) => { cue.cueIndex = index; });
  return { cues, language: typeof result.lang === "string" && /^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/i.test(result.lang) ? result.lang : undefined };
}
