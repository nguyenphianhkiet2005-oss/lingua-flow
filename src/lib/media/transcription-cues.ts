import { createStableId } from "../domain/ids.ts";
import type { SubtitleCue } from "./subtitles.ts";

export type SpeechChunk = { timestamp?: [number | null, number | null]; text?: string };

/** Preserve only actual, playable timestamps. Never invent a zero start or an
 * artificial duration for missing model timestamps. A small end rounding
 * difference is clamped to the decoded media duration. */
export function prepareTranscriptionCues(chunks: readonly SpeechChunk[], durationMs: number): { cues: SubtitleCue[]; dropped: number } {
  const cues: SubtitleCue[] = [];
  if (!Number.isFinite(durationMs) || durationMs <= 0) return { cues, dropped: chunks.length };
  const duration = Math.floor(durationMs);
  for (const chunk of chunks) {
    const [start, end] = chunk.timestamp ?? [];
    const text = chunk.text?.replace(/\s+/g, " ").trim() ?? "";
    if (!text || typeof start !== "number" || typeof end !== "number" || !Number.isFinite(start) || !Number.isFinite(end) ||
        start < 0 || end <= start) continue;
    const startMs = Math.round(start * 1000);
    const endMs = Math.min(duration, Math.round(end * 1000));
    if (endMs <= startMs || end * 1000 > duration + 250 || (cues.length && startMs < cues[cues.length - 1].startMs)) continue;
    cues.push({ id: createStableId("cue"), cueIndex: cues.length, startMs, endMs, text, normalizedText: text, origin: "local-asr" });
  }
  return { cues, dropped: chunks.length - cues.length };
}

export function editTranscriptionCue(cues: readonly SubtitleCue[], id: string, text: string): SubtitleCue[] {
  return cues.map(cue => cue.id === id ? { ...cue, text, normalizedText: text.replace(/\s+/g, " ").trim() } : cue);
}

export function confirmTranscriptionCues(cues: readonly SubtitleCue[]): SubtitleCue[] | null {
  if (!cues.length || cues.some(cue => !cue.text.trim())) return null;
  return cues.map(cue => ({ ...cue, text: cue.text.trim(), normalizedText: cue.text.replace(/\s+/g, " ").trim() }));
}
