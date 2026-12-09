import type { AiTutorRequest, AiTutorResponse } from "@/types/ai-tutor";

function candidateWords(sentence: string): string[] {
  return [...new Set(sentence.toLocaleLowerCase().replace(/[^\p{L}\p{N}' -]/gu, "").split(/\s+/))]
    .filter((word) => word.length >= 5)
    .slice(0, 5);
}

export function createLocalTutorResponse(request: AiTutorRequest): AiTutorResponse {
  const { sentence, targetLanguage } = request;
  const words = candidateWords(sentence);
  const vocabulary = words.map((term) => ({
    term,
    meaning: "Local-only mode does not infer a definition. Confirm this term with a trusted dictionary.",
    kind: "word" as const,
    example: sentence,
    exampleTranslation: "Example translation unavailable in local-only mode.",
  }));
  return {
    mode: "local-deterministic",
    provider: "LinguaFlow local deterministic analyzer",
    capabilities: { translate: "unavailable", explain: "unavailable", vocabulary: "supported", grammar: "unavailable", structure: "unavailable", expression: "unavailable", practice: "supported" },
    warnings: ["Translation, grammar, sentence structure, and expression analysis require a configured provider. No invented linguistic result is shown."],
    notice: "Local analysis used only the selected sentence and lesson context. No external AI request was made.",
    translation: "Translation into " + targetLanguage + " is unavailable in local-only mode.",
    explanation: {
      meaning: "Sentence meaning is unavailable without a configured analysis provider.",
      intent: "Speaker intent is not inferred locally.",
      usage: "Contextual usage analysis is unavailable locally.",
    },
    vocabulary,
    grammar: [{
      structure: "Grammar analysis unavailable",
      explanation: "The local provider does not claim grammar analysis it cannot verify.",
      whyHere: "No external model or complete local grammar engine is enabled.",
      example: sentence,
      exampleTranslation: "Example translation unavailable in local-only mode.",
    }],
    structure: {
      subject: "Not determined locally.",
      predicate: "Not determined locally.",
      objects: "Not determined locally.",
      clauses: "Not determined locally.",
      explanation: "Sentence structure requires a configured parser or provider.",
    },
    expression: {
      expression: "No expression detected locally.",
      tone: "Unknown.",
      register: "Unknown.",
      explanation: "Tone, idiom, and cultural nuance are not inferred in local-only mode.",
    },
    questions: [{
      question: "Which sentence is the selected learning material?",
      choices: [sentence, "A different sentence.", "No sentence was selected.", "This is unavailable."],
      correctAnswer: 0,
      explanation: "This exercise is generated deterministically from the selected sentence.",
    }],
  };
}
