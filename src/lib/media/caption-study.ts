import type { SavedSentence } from "../../app/lib/demoData.ts";
import { savedSentenceAnswer } from "../../app/lib/savedSentences.ts";
import { preservesSubtitleFacts } from "../ai/local-translation.ts";
import type { SubtitleCue } from "./subtitles.ts";

export type CaptionTranslation = { text: string; origin: "learner" | "model"; blocked?: boolean };

// Only apply an explicitly saved translation to the exact original timed cue and
// language pair. A joined-sentence study answer is not a timed subtitle.
export function savedCaptionTranslations(cues: readonly SubtitleCue[], saved: readonly SavedSentence[], lessonId: string | undefined, source: string, target: string): Record<string, CaptionTranslation> {
  if (!lessonId) return {};
  const byCue = new Map(cues.map(cue => [cue.id, cue]));
  const entries: Record<string, CaptionTranslation> = {};
  for (const item of saved) {
    const cue = item.sourceCueId ? byCue.get(item.sourceCueId) : undefined;
    if (!cue || item.lessonId !== lessonId || item.language !== source || item.targetLanguage !== target || item.sourceText !== cue.text) continue;
    if (item.translationOrigin !== "learner" && item.translationOrigin !== "local-model") continue;
    const text = savedSentenceAnswer(item);
    if (!text) continue;
    const blocked = source === "English" && target === "Vietnamese" && !preservesSubtitleFacts(cue.text, text);
    entries[cue.id] = { text, origin: item.translationOrigin === "learner" ? "learner" : "model", ...(blocked ? { blocked: true } : {}) };
  }
  return entries;
}

export function captionWork(cues: readonly SubtitleCue[], translated: Readonly<Record<string, string>>, saved: Readonly<Record<string, CaptionTranslation>>, mismatch: Readonly<Record<string, { text: string }>>) {
  const pending: SubtitleCue[] = [];
  let available = 0, blocked = 0;
  for (const cue of cues) {
    const preferred = saved[cue.id];
    if (preferred?.blocked) blocked++;
    else if (preferred?.text || translated[cue.id]) available++;
    else if (mismatch[cue.id]?.text === cue.text) blocked++;
    else pending.push(cue);
  }
  return { available, blocked, pending };
}
