import type { SavedSentence } from "../../app/lib/demoData.ts";
import { savedSentenceAnswer } from "../../app/lib/savedSentences.ts";
import { modelSemanticWarning, preservesSubtitleFacts } from "../ai/local-translation.ts";
import { translateStructuredSentence } from "../ai/structured-translation.ts";
import { adjacentSubtitleContext, buildCompleteSentenceContext, type SubtitleCue } from "./subtitles.ts";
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
    const blocked = source === "English" && target === "Vietnamese" && (!preservesSubtitleFacts(cue.text, text) || (item.translationOrigin === "local-model" && !!modelSemanticWarning(cue.text, text)));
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


// A complete-sentence translation covers a range, not an alignment to each
// fragment. Never overwrite the timed source cue or an exact saved cue answer.
export type JoinedCaptionGroup = { key: string; text: string; cueIds: string[]; startMs: number; endMs: number };
export type JoinedModelAnswer = { sourceText: string; translation: string; sourceLanguage: string; targetLanguage: string };

export function joinedCaptionGroups(cues: readonly SubtitleCue[], source: string, target: string): JoinedCaptionGroup[] {
  if (source !== "English" || target !== "Vietnamese") return [];
  const groups: JoinedCaptionGroup[] = [];
  for (let i = 0; i < cues.length; i++) {
    // The context helper accepts at most 3 cues. Keep one additional
    // neighbour on each side to detect a longer continuation and abstain.
    const context = buildCompleteSentenceContext(cues.slice(Math.max(0, i - 3), i + 4), cues[i].id);
    if (!context || context.cueIds[0] !== cues[i].id) continue;
    groups.push({ key: JSON.stringify(context.cueIds), text: context.text, cueIds: context.cueIds, startMs: cues[i].startMs, endMs: cues[i + context.cueCount - 1].endMs });
  }
  return groups;
}

export function joinedCaptionAnswers(groups: readonly JoinedCaptionGroup[], saved: readonly SavedSentence[], model: Readonly<Record<string, JoinedModelAnswer>>, lessonId: string | undefined, source: string, target: string): Record<string, CaptionTranslation> {
  const output: Record<string, CaptionTranslation> = {};
  for (const group of groups) {
    const item = lessonId ? saved.find(item => item.lessonId === lessonId && item.language === source && item.targetLanguage === target &&
      !!item.sourceCueId && group.cueIds.includes(item.sourceCueId) && item.sourceText === group.text &&
      ["learner","local-model","local-rule"].includes(item.translationOrigin ?? "") && !!savedSentenceAnswer(item)) : undefined;
    if (item) {
      const text = savedSentenceAnswer(item);
      output[group.key] = { text, origin: item.translationOrigin === "learner" ? "learner" : item.translationOrigin === "local-rule" ? "rule" : "model",
        ...((!preservesSubtitleFacts(group.text, text) || (item.translationOrigin === "local-model" && !!modelSemanticWarning(group.text, text))) ? { blocked: true } : {}) };
      continue;
    }
    const rule = translateStructuredSentence(group.text, source, target);
    if (rule && preservesSubtitleFacts(group.text, rule.translation)) {
      output[group.key] = { text: rule.translation, origin: "rule" };
      continue;
    }
    const answer = model[group.key];
    if (answer && answer.sourceText === group.text && answer.sourceLanguage === source && answer.targetLanguage === target &&
      answer.translation.trim() && preservesSubtitleFacts(group.text, answer.translation) && !modelSemanticWarning(group.text, answer.translation)) output[group.key] = { text: answer.translation, origin: "model" };
  }
  return output;
}

export function joinedCaptionWork(pending: readonly SubtitleCue[], groups: readonly JoinedCaptionGroup[], answers: Readonly<Record<string, CaptionTranslation>>, failures: Readonly<Record<string, string>>) {
  const byCue = new Map(groups.flatMap(group => group.cueIds.map(id => [id, group] as const)));
  const uncovered: SubtitleCue[] = [];
  let covered = 0, blocked = 0;
  for (const cue of pending) {
    const group = byCue.get(cue.id);
    const answer = group && answers[group.key];
    if (answer?.blocked || (!answer && group && failures[group.key] === group.text)) blocked++;
    else if (answer?.text) covered++;
    else uncovered.push(cue);
  }
  return { pending: uncovered, covered, blocked };
}
