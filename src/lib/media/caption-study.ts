import type { SavedSentence } from "../../app/lib/demoData.ts";
import { savedSentenceAnswer } from "../../app/lib/savedSentences.ts";
import { preservesSubtitleFacts } from "../ai/local-translation.ts";
import { translateStructuredSentence } from "../ai/structured-translation.ts";
import { adjacentSubtitleContext, type SubtitleCue } from "./subtitles.ts";
import { translateContextualSentence } from "../ai/contextual-translation.ts";

export type CaptionTranslation = { text: string; origin: "learner" | "model" | "rule"; blocked?: boolean };

// Only apply an explicitly saved translation to the exact original timed cue and
// language pair. A joined-sentence study answer is not a timed subtitle.
export function savedCaptionTranslations(cues: readonly SubtitleCue[], saved: readonly SavedSentence[], lessonId: string | undefined, source: string, target: string): Record<string, CaptionTranslation> {
  if (!lessonId) return {};
  const byCue = new Map(cues.map(cue => [cue.id, cue]));
  const entries: Record<string, CaptionTranslation> = {};
  for (const item of saved) {
    const cue = item.sourceCueId ? byCue.get(item.sourceCueId) : undefined;
    if (!cue || item.lessonId !== lessonId || item.language !== source || item.targetLanguage !== target || item.sourceText !== cue.text) continue;
    if (item.translationOrigin !== "learner" && item.translationOrigin !== "local-model" && item.translationOrigin !== "local-rule") continue;
    const text = savedSentenceAnswer(item);
    if (!text) continue;
    const blocked = source === "English" && target === "Vietnamese" && !preservesSubtitleFacts(cue.text, text);
    entries[cue.id] = { text, origin: item.translationOrigin === "learner" ? "learner" : item.translationOrigin === "local-rule" ? "rule" : "model", ...(blocked ? { blocked: true } : {}) };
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

// Computed from the current original cues; no cache, model download or inferred
// alignment of a joined sentence. The learner's saved interpretation still wins.
export function structuredCaptionTranslations(cues: readonly SubtitleCue[], source: string, target: string): Record<string, string> {
  return Object.fromEntries(cues.flatMap((cue, index) => {
    const rule = translateStructuredSentence(cue.text, source, target) ?? translateContextualSentence(cue.text, adjacentSubtitleContext(cues.slice(Math.max(0,index-1),index+2),cue.id), source, target);
    return rule && preservesSubtitleFacts(cue.text, rule.translation) ? [[cue.id, rule.translation]] : [];
  }));
}
