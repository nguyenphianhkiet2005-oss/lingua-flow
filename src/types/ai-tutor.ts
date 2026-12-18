export const AI_TUTOR_ACTIONS = [
  "translate",
  "explain",
  "vocabulary",
  "grammar",
  "structure",
  "expression",
  "practice",
] as const;

export type AiTutorAction = (typeof AI_TUTOR_ACTIONS)[number];

export type AiTutorRequest = {
  lessonId?: string;
  sentenceId?: string;
  sentence: string;
  surroundingTranscript: string[];
  sourceLanguage: string;
  targetLanguage: string;
  explanationLanguage: string;
};

export type AiTutorResponse = {
  mode: "local-deterministic" | "mock-demo" | "remote";
  provider?: string;
  metadata?: {
    engine: string;
    language: string;
    tokenCount: number;
    limitations: string[];
  };
  capabilities?: Partial<Record<AiTutorAction, "supported" | "unavailable">>;
  warnings?: string[];
  notice: string;
  translation: string;
  explanation: {
    meaning: string;
    intent: string;
    usage: string;
  };
  vocabulary: {
    term: string;
    meaning: string;
    kind: "word" | "collocation" | "phrasal verb" | "idiom";
    example: string;
    exampleTranslation: string;
  }[];
  grammar: {
    structure: string;
    explanation: string;
    whyHere: string;
    evidence?: string;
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
  questions: {
    question: string;
    choices: string[];
    correctAnswer: number;
    explanation: string;
  }[];
};
