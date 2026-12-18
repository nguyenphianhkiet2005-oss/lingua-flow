// One rule-selection decision for captions and the sentence tutor. Never
// broaden the closed grammar or infer context for a joined sentence.
import type { SavedSentence } from "../../app/lib/demoData.ts";
import { savedSentenceAnswer } from "../../app/lib/savedSentences.ts";
import { translateContextualSentence } from "./contextual-translation.ts";
import { modelSemanticWarning, preservesSubtitleFacts } from "./local-translation.ts";
import { translateStructuredSentence } from "./structured-translation.ts";

export type RuleSentenceSuggestion = { translation: string; kind: "structured" | "contextual"; evidence?: string };

export function sentenceRuleSuggestion(sentence: string, sourceLanguage: string, targetLanguage: string, nearby: readonly string[] = []): RuleSentenceSuggestion | undefined {
  const structured = translateStructuredSentence(sentence, sourceLanguage, targetLanguage);
  if (structured && preservesSubtitleFacts(sentence, structured.translation)) return { translation: structured.translation, kind: "structured" };
  // If a recognized structured answer fails the fact check, do not replace it
  // with another rule silently.
  if (structured) return;
  const context = translateContextualSentence(sentence, nearby, sourceLanguage, targetLanguage);
  if (context && preservesSubtitleFacts(sentence, context.translation)) return { translation: context.translation, kind: "contextual", evidence: context.evidence };
}

// The caller has already matched the lesson and cue identity. Verify the
// exact source and language pair again before reusing any saved answer.
export function usableSavedStudyAnswer(saved: SavedSentence | undefined, sentence: string, sourceLanguage: string, targetLanguage: string): string | undefined {
  if (!saved || saved.sourceText !== sentence || saved.language !== sourceLanguage || saved.targetLanguage !== targetLanguage ||
      !["learner", "local-rule", "local-model"].includes(saved.translationOrigin ?? "")) return;
  const answer = savedSentenceAnswer(saved);
  if (!answer) return;
  if (sourceLanguage === "English" && targetLanguage === "Vietnamese" &&
      (!preservesSubtitleFacts(sentence, answer) || (saved.translationOrigin === "local-model" && modelSemanticWarning(sentence, answer)))) return;
  return answer;
}
