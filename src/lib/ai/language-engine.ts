import type { AiTutorRequest } from "@/types/ai-tutor";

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

function grammarAnalysis(sentence: string): LanguageEngineResult["grammar"] {
  const text = sentence.trim();
  const lower = text.toLocaleLowerCase();
  const results: LanguageEngineResult["grammar"] = [];
  const add = (structure: string, explanation: string, whyHere: string, example: string) => results.push({ structure, explanation, whyHere, example, exampleTranslation: "Example translation unavailable without a translation provider." });

  if (/\bshould\s+have\s+\w+ed\b/.test(lower) || /\bshould\s+have\s+(?:been|gone|written|made|known)\b/.test(lower)) {
    add("modal perfect: should have + past participle", "A modal verb combines with have and a past participle to evaluate a past action or missed obligation.", "The sentence contains should followed by have and a past participle.", "You should have called earlier.");
  }
  if (/^\s*if\b[^,.!?]*\bhad\b[^,.!?]*,?\s*(?:i|you|he|she|we|they|it)\s+would\s+have\b/i.test(text) || /\bwould\s+have\s+\w+ed\b/.test(lower) && /\bif\b[^,.!?]*\bhad\b/.test(lower)) {
    add("third conditional: if + past perfect, would have + past participle", "This conditional pattern describes an unreal past condition and its unreal past result.", "The sentence pairs an if-clause containing had with a result clause containing would have.", "If I had known, I would have acted sooner.");
  }
  if (/\b(?:am|is|are|was|were|be|been)\s+(?:being\s+)?(?:\w+ed|written|made|built|known)\b/.test(lower)) {
    add("passive voice", "A form of be is followed by a past participle; the grammatical subject receives the action.", "The sentence contains a be auxiliary followed by a recognizable past participle.", "The report was reviewed yesterday.");
  }
  if (/\b(?:has|have)\s+been\s+\w+ing\b/.test(lower)) {
    add("present perfect progressive", "Have or has been combines with an -ing form for an action continuing from the past into the present.", "The sentence contains has/have been followed by an -ing verb.", "She has been studying all morning.");
  }
  if (/\b(?:look|looks|looked|looking)\s+forward\s+to\s+\w+ing\b/.test(lower)) {
    add("look forward to + gerund", "The expression look forward to is followed by a noun or gerund, not an infinitive.", "The sentence uses to as part of the expression and follows it with an -ing form.", "I look forward to hearing from you.");
  }
  if (!results.length) {
    const tense = /\b(?:am|is|are)\s+\w+ing\b/.test(lower)
      ? "present progressive"
      : /\b(?:will|shall)\s+\w+\b/.test(lower)
        ? "future with will/shall"
        : /\b(?:was|were)\s+\w+ing\b/.test(lower)
          ? "past progressive"
          : /\b\w+ed\b/.test(lower)
            ? "simple past candidate"
            : "no supported grammar pattern detected";
    add(tense, tense === "no supported grammar pattern detected" ? "The local engine did not find a pattern it can verify." : "The local engine identified a surface verb pattern; this is not a full parse.", "Only verified surface markers are reported locally.", text);
  }
  return results;
}

function structureAnalysis(sentence: string): LanguageEngineResult["structure"] {
  const tokens = tokenize(sentence);
  const lowerTokens = tokens.map((token) => token.toLocaleLowerCase());
  const clauseMarkers = ["if", "because", "although", "when", "which", "who", "that"];
  const markerIndex = lowerTokens.findIndex((token) => clauseMarkers.includes(token));
  const splitIndex = lowerTokens.findIndex((token) => ["am", "is", "are", "was", "were", "has", "have", "had", "will", "would", "should", "could", "can", "must"].includes(token));
  const subject = tokens.slice(0, splitIndex > 0 ? splitIndex : Math.max(1, Math.min(2, tokens.length))).join(" ");
  const predicate = tokens.slice(splitIndex > 0 ? splitIndex : Math.max(1, Math.min(2, tokens.length))).join(" ");
  const clauses = markerIndex >= 0 ? `Subordinate clause marker: ${tokens[markerIndex]}. The sentence contains at least two clause-like parts.` : "One independent clause boundary detected; a full dependency parse is unavailable locally.";
  return {
    subject: subject || "Not determined locally.",
    predicate: predicate || "Not determined locally.",
    objects: predicate ? "Object boundaries are not reliably determined by the lightweight parser." : "Not determined locally.",
    clauses,
    explanation: "This is a transparent surface analysis based on token and auxiliary positions, not a full constituency or dependency parse.",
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
  const language = request.sourceLanguage.toLocaleLowerCase() === "english" ? "English" : request.sourceLanguage;
  if (language !== "English") {
    return {
      vocabulary: [],
      grammar: [{ structure: "Unsupported source language", explanation: "The lightweight grammar engine currently verifies English surface patterns only.", whyHere: "No multilingual parser is bundled.", example: request.sentence, exampleTranslation: "Unavailable." }],
      structure: { subject: "Unavailable.", predicate: "Unavailable.", objects: "Unavailable.", clauses: "Unavailable.", explanation: "Select English source language or install a compatible local language model." },
      expression: { expression: "Unavailable.", tone: "Unknown", register: "Unknown", explanation: "The local expression lexicon currently supports English only." },
      metadata: { engine: "linguaflow-rule-engine/1", language, tokenCount: tokens.length, limitations: ["English-only surface analysis", "No dictionary definitions", "No translation model"] },
    };
  }
  return { vocabulary: extractVocabulary(request.sentence), grammar: grammarAnalysis(request.sentence), structure: structureAnalysis(request.sentence), expression: expressionAnalysis(request.sentence), metadata: { engine: "linguaflow-rule-engine/1", language, tokenCount: tokens.length, limitations: ["Surface patterns, not a full dependency parser", "No bundled dictionary definitions", "Translation requires an explicitly downloaded local model"] } };
}
