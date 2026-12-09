import type { AiTutorRequest, AiTutorResponse } from "@/types/ai-tutor";
import { analyzeSentence } from "./language-engine.ts";

export function createLocalTutorResponse(request: AiTutorRequest): AiTutorResponse {
  const { sentence, targetLanguage } = request;
  const analysis = analyzeSentence(request);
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
    questions: [{
      question: "Which sentence is the selected learning material?",
      choices: [sentence, "A different sentence.", "No sentence was selected.", "This is unavailable."],
      correctAnswer: 0,
      explanation: "This exercise is generated deterministically from the selected sentence.",
    }],
  };
}
