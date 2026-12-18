import type { AiTutorRequest, AiTutorResponse } from "@/types/ai-tutor";
import { analyzeSentence } from "./language-engine.ts";
import { studyGrammar } from "./study-grammar.ts";

export function createLocalTutorResponse(request: AiTutorRequest): AiTutorResponse {
  const { sentence, targetLanguage } = request;
  const analysis = analyzeSentence(request);
  const words = [...sentence.matchAll(/\p{L}{3,}/gu)];
  const target = words.find((word) => word[0].length >= 5) ?? words[0];
  const alternatives = target
    ? [...new Set(words.map((word) => word[0].toLowerCase()))].filter((word) => word !== target[0].toLowerCase()).slice(0, 3)
    : [];
  const choices = target ? [target[0], ...alternatives].sort((a, b) => a.localeCompare(b)) : [];
  const vietnamese = request.explanationLanguage.toLowerCase() === "vietnamese";
  const grammarQuestions = analysis.metadata.language === "English"
    ? studyGrammar(sentence, vietnamese).map((item, index) => {
      const question = item.practice;
      const offset = (sentence.length + index) % question.choices.length;
      const options = [...question.choices.slice(offset), ...question.choices.slice(0, offset)];
      return { ...question, choices: options, correctAnswer: options.indexOf(question.choices[question.correctAnswer]) };
    }) : [];
  const cloze = target && choices.length >= 2 ? [{
      question: `Điền từ còn thiếu: ${sentence.slice(0, target.index)}____${sentence.slice(target.index + target[0].length)}`,
      choices,
      correctAnswer: choices.indexOf(target[0]),
      explanation: `Câu gốc: ${sentence}`,
    }] : [];
  return {
    mode: "local-deterministic",
    provider: analysis.metadata.engine,
    metadata: analysis.metadata,
    capabilities: { translate: "unavailable", explain: "unavailable", vocabulary: "supported", grammar: analysis.metadata.language === "English" ? "supported" : "unavailable", structure: analysis.metadata.language === "English" ? "supported" : "unavailable", expression: analysis.metadata.language === "English" ? "supported" : "unavailable", practice: "supported" },
    warnings: analysis.metadata.limitations,
    notice: `Local language engine analyzed the selected sentence (${analysis.metadata.tokenCount} tokens). No external AI request was made.`,
    translation: "Translation into " + targetLanguage + " is unavailable in local-only mode.",
    explanation: {
      meaning: "Sentence meaning is unavailable without a configured analysis provider.",
      intent: "Speaker intent is not inferred locally.",
      usage: "Contextual usage analysis is unavailable locally.",
    },
    vocabulary: analysis.vocabulary,
    grammar: analysis.grammar,
    structure: analysis.structure,
    expression: analysis.expression,
    questions: [...cloze, ...grammarQuestions],
  };
}
