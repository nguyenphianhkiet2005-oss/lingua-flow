import { modelSemanticWarning } from "../../lib/ai/local-translation.ts";
import type { SavedSentence } from "./demoData.ts";

export function savedSentenceAnswer(item: Pick<SavedSentence, "translation">): string {
  const value = typeof item.translation === "string" ? item.translation.trim() : "";
  // Older versions used this placeholder as a flashcard answer.
  return value === "Translation unavailable in local-only mode." ? "" : value;
}

export function hasSavedSentenceAnswer(item: Pick<SavedSentence, "translation">): boolean {
  return !!savedSentenceAnswer(item);
}

export function savedSentenceModelWarning(item: SavedSentence): string | undefined {
  if (item.translationOrigin !== "local-model" || item.language !== "English" || item.targetLanguage !== "Vietnamese" || !hasSavedSentenceAnswer(item)) return;
  return modelSemanticWarning(item.sourceText, savedSentenceAnswer(item));
}

export function savedSentenceOrigin(item: SavedSentence): string {
  if (!hasSavedSentenceAnswer(item)) return "Chưa có bản dịch";
  if (item.translationOrigin === "learner") return "Bản dịch do bạn nhập";
  if (item.translationOrigin === "local-model") return "Bản dịch gợi ý từ mô hình · chưa xác minh";
  if (item.translationOrigin === "local-rule") return "Bản dịch theo cấu trúc · chưa xác minh";
  if (item.translationOrigin === "sample") return "Bản dịch bài mẫu";
  return "Nguồn bản dịch chưa ghi nhận";
}

type SentenceIdentity = Pick<SavedSentence, "lessonId" | "sourceText" | "language" | "targetLanguage" | "sourceCueId">;
export function matchingSavedSentence(item: SavedSentence, identity: SentenceIdentity, groupCueIds?: readonly string[]): boolean {
  return item.lessonId === identity.lessonId && item.sourceText === identity.sourceText &&
    item.language === identity.language && item.targetLanguage === identity.targetLanguage &&
    (groupCueIds ? !!item.sourceCueId && groupCueIds.includes(item.sourceCueId) : item.sourceCueId === identity.sourceCueId);
}

export function upsertSavedSentence(items: readonly SavedSentence[], next: SavedSentence, groupCueIds?: readonly string[]): SavedSentence[] {
  const existing = items.find((item) => matchingSavedSentence(item, next, groupCueIds));
  if (!existing) return [next, ...items];
  return items.map((item) => item.id === existing.id ? {
    ...item,
    translation: next.translation.trim(),
    translationOrigin: next.translationOrigin,
  } : item);
}
