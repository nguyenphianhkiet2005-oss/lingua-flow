import type { AiTutorRequest } from "@/types/ai-tutor";
import { studyGrammar } from "./study-grammar.ts";

export type LanguageEngineVocabulary = {
  term: string;
  meaning: string;
  kind: "word" | "collocation" | "phrasal verb" | "idiom";
  example: string;
  exampleTranslation: string;
};

export type LanguageEngineResult = {
  vocabulary: LanguageEngineVocabulary[];
  grammar: {
    structure: string;
    explanation: string;
    whyHere: string;
    example: string;
    exampleTranslation: string;
    evidence?: string;
  }[];
  structure: {
    subject: string;
    predicate: string;
    objects: string;
    clauses: string;
    explanation: string;
  };
  expression: {
    expression: string;
    tone: string;
    register: string;
    explanation: string;
  };
  metadata: {
    engine: string;
    language: string;
    tokenCount: number;
    limitations: string[];
  };
};

const stopWords = new Set([
  "a", "an", "and", "are", "as", "at", "be", "been", "being", "but", "by", "for", "from", "had", "has", "have", "he", "her", "here", "him", "his", "i", "if", "in", "is", "it", "its", "me", "my", "of", "on", "or", "our", "she", "that", "the", "their", "them", "there", "they", "this", "to", "was", "we", "were", "what", "when", "which", "who", "will", "with", "would", "you", "your",
]);

const irregularPast = new Set(["been", "bought", "brought", "built", "came", "did", "found", "gave", "gone", "had", "heard", "known", "made", "met", "read", "said", "saw", "sent", "studied", "told", "thought", "wrote", "written"]);

function tokenize(sentence: string): string[] {
  return sentence.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) ?? [];
}

function normalizeWord(word: string): string {
  const lower = word.toLocaleLowerCase();
  if (lower.length > 5 && lower.endsWith("ies")) return lower.slice(0, -3) + "y";
  if (lower.length > 5 && lower.endsWith("ing")) return lower.slice(0, -3);
  if (lower.length > 4 && lower.endsWith("ed")) return lower.slice(0, -2);
  if (lower.length > 4 && lower.endsWith("s") && !lower.endsWith("ss")) return lower.slice(0, -1);
  return lower;
}

function guessPartOfSpeech(word: string, index: number, tokens: string[]): string {
  const lower = word.toLocaleLowerCase();
  if (["should", "could", "would", "might", "may", "must", "can", "shall", "will"].includes(lower)) return "modal verb";
  if (["a", "an", "the", "this", "that", "these", "those"].includes(lower)) return "determiner";
  if (["and", "but", "or", "if", "when", "because", "although"].includes(lower)) return "conjunction";
  if (lower.endsWith("ly")) return "adverb";
  if (lower.endsWith("tion") || lower.endsWith("ment") || lower.endsWith("ness") || lower.endsWith("ity")) return "noun";
  if (lower.endsWith("ing")) return "gerund / present participle";
  if (lower.endsWith("ed") || irregularPast.has(lower)) return "past verb / participle";
  if (index > 0 && ["a", "an", "the"].includes(tokens[index - 1]?.toLocaleLowerCase())) return "noun or adjective";
  return "content word";
}

function extractVocabulary(sentence: string): LanguageEngineVocabulary[] {
  const tokens = tokenize(sentence);
  const seen = new Set<string>();
  return tokens
    .map((token, index) => ({ token, index, normalized: normalizeWord(token) }))
    .filter(({ normalized }) => normalized.length >= 3 && !stopWords.has(normalized) && !seen.has(normalized))
    .slice(0, 8)
    .map(({ token, index, normalized }) => {
      seen.add(normalized);
      return {
        term: normalized,
        meaning: `Candidate ${guessPartOfSpeech(token, index, tokens)}: local engine found the term in the selected sentence; a dictionary definition is not bundled.`,
        kind: "word" as const,
        example: sentence,
        exampleTranslation: "Example translation unavailable without a translation provider.",
      };
    });
}

function grammarAnalysis(sentence: string, vietnamese: boolean): LanguageEngineResult["grammar"] {
  const results = studyGrammar(sentence, vietnamese);
  if (results.length) return results.map(({ structure, explanation, whyHere, evidence, example, exampleTranslation }) =>
    ({ structure, explanation, whyHere, evidence, example, exampleTranslation }));
  return [{
    structure: vietnamese ? "Chưa nhận diện được mẫu ngữ pháp" : "No supported grammar pattern detected",
    explanation: vietnamese ? "Bộ quy tắc nhỏ chưa nhận diện được mẫu đủ rõ trong câu này. Điều đó không có nghĩa câu sai." : "The small rule engine did not find a supported pattern. This does not mean the sentence is incorrect.",
    whyHere: vietnamese ? "Không suy đoán khi chưa có dấu hiệu rõ." : "No unsupported grammatical claim is made.",
    example: "", exampleTranslation: "",
  }];
}

function structureAnalysis(sentence: string, vietnamese: boolean): LanguageEngineResult["structure"] {
  // Only split a short initial subject and a known finite verb. Never guess based on token count.
  const match = sentence.trim().match(/^((?:the|a|an|my|our|your|his|her|their) [a-z]+(?: [a-z]+)?|i|you|he|she|it|we|they) ((?:uses|leaves|blocks|stores|weighs|works|contains|provides|needs|requires|collects|sends|receives|reads|writes|opens|closes|starts|ends|moves|am|is|are|was|were|has|have|had|will|would|should|could|can|must|do|does|did)\b[^.!?;]*)(?:[.!?])?$/i);
  const unknown = vietnamese ? "Chưa xác định đáng tin cậy." : "Not determined reliably.";
  return {
    subject: match?.[1] ?? unknown,
    predicate: match?.[2] ?? unknown,
    objects: unknown,
    clauses: unknown,
    explanation: vietnamese
      ? "Chỉ gợi ý ranh giới chủ ngữ và vị ngữ khi mẫu đầu câu đủ rõ. Không suy đoán tân ngữ hoặc mệnh đề; đây không phải phân tích cú pháp đầy đủ."
      : "Only a bounded opening subject and known finite verb are used to suggest a boundary. Objects and clauses are not guessed; this is not a full parse.",
  };
}

function expressionAnalysis(sentence: string): LanguageEngineResult["expression"] {
  const lower = sentence.toLocaleLowerCase();
  const knownPatterns = [
    { pattern: /\blook(?:s|ed|ing)?\s+forward\s+to\s+\w+ing\b/, label: "look forward to", explanation: "A conventional expression for anticipating an event positively." },
    { pattern: /\bwould\s+have\b/, label: "would have", explanation: "A conditional result marker; it is not automatically an idiom." },
  ];
  const match = knownPatterns.find((item) => item.pattern.test(lower));
  if (!match) return { expression: "No verified idiom or fixed expression detected.", tone: "Unknown", register: "Unknown", explanation: "The local expression lexicon is deliberately conservative and does not label ordinary phrases as idioms." };
  return { expression: match.label, tone: "Context-dependent", register: "Neutral", explanation: match.explanation };
}

export function analyzeSentence(request: AiTutorRequest): LanguageEngineResult {
  const tokens = tokenize(request.sentence);
  const vietnamese = request.explanationLanguage.toLowerCase() === "vietnamese";
  const language = request.sourceLanguage.toLocaleLowerCase() === "english" ? "English" : request.sourceLanguage;
  if (language !== "English") {
    return {
      vocabulary: [],
      grammar: [{ structure: "Unsupported source language", explanation: vietnamese ? "Hiện chỉ có quy tắc ngữ pháp tiếng Anh; chưa kiểm chứng ngữ pháp ngôn ngữ này." : "The lightweight grammar engine currently supports English surface patterns only.", whyHere: vietnamese ? "Không dùng quy tắc tiếng Anh cho ngôn ngữ khác." : "No multilingual parser is bundled.", example: "", exampleTranslation: "" }],
      structure: { subject: "Unavailable.", predicate: "Unavailable.", objects: "Unavailable.", clauses: "Unavailable.", explanation: "Select English source language or install a compatible local language model." },
      expression: { expression: "Unavailable.", tone: "Unknown", register: "Unknown", explanation: "The local expression lexicon currently supports English only." },
      metadata: { engine: "linguaflow-rule-engine/2", language, tokenCount: tokens.length, limitations: ["English-only surface analysis", "No dictionary definitions", "No translation model"] },
    };
  }
  return { vocabulary: extractVocabulary(request.sentence), grammar: grammarAnalysis(request.sentence, vietnamese), structure: structureAnalysis(request.sentence, vietnamese), expression: expressionAnalysis(request.sentence), metadata: { engine: "linguaflow-rule-engine/2", language, tokenCount: tokens.length, limitations: ["Surface patterns, not a full dependency parser", "No bundled dictionary definitions", "Translation requires an explicitly downloaded local model"] } };
}
