import type { VocabularyItem } from "./demoData.ts";

/** Old rule-engine candidates are not dictionary definitions and must not become review answers. */
export function vocabularyAnswer(item: Pick<VocabularyItem, "translation">): string {
  const value = typeof item.translation === "string" ? item.translation.trim() : "";
  if (/^Candidate .+: local engine found the term in the selected sentence; a dictionary definition is not bundled\.$/i.test(value)) return "";
  if (/^(?:Translation(?: into .+)? (?:is )?unavailable in local-only mode\.?|Example translation unavailable without a translation provider\.?|Unavailable\.?)$/i.test(value)) return "";
  return value;
}

export function hasVocabularyAnswer(item: Pick<VocabularyItem, "translation">): boolean {
  return !!vocabularyAnswer(item);
}

export function vocabularyOrigin(item: VocabularyItem): string {
  if (!hasVocabularyAnswer(item)) return "Chưa có nghĩa để ôn tập";
  if (item.isSample || item.translationOrigin === "sample") return "Từ mẫu";
  if (item.translationOrigin === "glossary") return "Gợi ý thuật ngữ LinguaFlow · đối chiếu ngữ cảnh";
  if (item.translationOrigin === "local-model") return "Gợi ý mô hình · chưa xác minh";
  if (item.translationOrigin === "learner") return "Nghĩa do bạn nhập";
  return "Nguồn bản dịch chưa ghi nhận";
}

type Identity = Pick<VocabularyItem, "word" | "language" | "targetLanguage" | "lessonId" | "sourceCueId" | "example">;
const normalize = (value: string) => value.trim().replace(/\s+/g," ").toLocaleLowerCase();

export function matchesStudyVocabulary(item: VocabularyItem, next: Identity): boolean {
  return !item.isSample && normalize(item.word) === normalize(next.word) &&
    item.language === next.language && item.targetLanguage === next.targetLanguage &&
    item.lessonId === next.lessonId && item.sourceCueId === next.sourceCueId &&
    item.example === next.example;
}

export function upsertStudyVocabulary(items: readonly VocabularyItem[], next: VocabularyItem): VocabularyItem[] {
  const existing = items.find(item => matchesStudyVocabulary(item, next));
  if (!existing) return [next, ...items];
  return items.map(item => item.id === existing.id ? { ...item, translation: next.translation.trim(), meaning: next.translation.trim(), translationOrigin: next.translationOrigin, exampleTranslation: next.exampleTranslation || item.exampleTranslation } : item);
}

/** Offer only contiguous spans of up to three source words around the selected token. */
export function studyPhraseOptions(source: string, anchor: string): string[] {
  const tokens = [...source.matchAll(/\p{L}[\p{L}\p{M}]*(?:['’][\p{L}\p{M}]+)*/gu)];
  const choices = new Set<string>(anchor ? [anchor] : []);
  for(let i=0;i<tokens.length;i++) {
    if(normalize(tokens[i][0]) !== normalize(anchor)) continue;
    for(let start=Math.max(0,i-2);start<=i;start++) {
      for(let end=i;end<Math.min(tokens.length,start+3);end++) {
        if(start===end) continue;
        const contiguous = tokens.slice(start,end).every((token,index) => /^\s+$/u.test(source.slice(token.index + token[0].length,tokens[start+index+1].index)));
        if(contiguous) choices.add(source.slice(tokens[start].index,tokens[end].index+tokens[end][0].length));
      }
    }
  }
  return [...choices].slice(0, 12);
}

/** A bounded guard for looping output, not semantic validation. */
export function usableWordSuggestion(value: string): boolean {
  if (!value.trim() || value.length > 400) return false;
  const tokens = value.toLocaleLowerCase().match(/\p{L}[\p{L}\p{M}]*/gu) ?? [];
  return tokens.length > 0 && !tokens.some((token,i) => i >= 2 && token === tokens[i-1] && token === tokens[i-2]);
}
