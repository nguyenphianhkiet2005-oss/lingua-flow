import type { SubtitleCue } from "./subtitles";

export type ClipAvailability = "none" | "loading" | "ready" | "error";
export type ClipPlayback = { cueId?: string; status: "idle" | "starting" | "playing" | "completed" | "error" };

export function listeningCues(cues: readonly SubtitleCue[]): SubtitleCue[] {
  return cues.filter(cue => cue.origin !== "pasted-start" && Number.isFinite(cue.startMs) && Number.isFinite(cue.endMs) &&
    cue.startMs >= 0 && cue.endMs - cue.startMs >= 500 && cue.endMs - cue.startMs <= 30000 &&
    cue.normalizedText.trim().length <= 350 && /\p{L}/u.test(cue.normalizedText) &&
    !/^[\[(].*[\])]$|^[♪♫]/u.test(cue.normalizedText.trim()));
}

// Ignore casing and sentence punctuation; preserve words, apostrophes, numbers,
// their signs/decimal/time separators, percent and degree symbols. Never infer synonyms.
export function dictationTokens(text: string): string[] {
  return text.normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'").replace(/−/g, "-")
    .match(/[-+]?\p{N}+(?:[.:,]\p{N}+)*|\p{L}[\p{L}\p{M}]*(?:['-][\p{L}\p{M}]+)*|[%°]/gu) ?? [];
}
export function matchesDictation(answer: string, reference: string): boolean {
  const expected = dictationTokens(reference);
  const received = dictationTokens(answer);
  return expected.length > 0 && expected.length === received.length && expected.every((word, i) => word === received[i]);
}
