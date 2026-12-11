import type { CEFRLevel } from "../content/types.ts";

export type DiagnosticSkill = "grammar" | "vocabulary" | "reading" | "listening" | "writing" | "speaking";
export type DiagnosticQuestionKind = "choice" | "guided";
export type DiagnosticConfidence = "insufficient" | "limited" | "moderate";

export interface DiagnosticQuestion {
  id: string;
  skill: DiagnosticSkill;
  level: CEFRLevel;
  kind: DiagnosticQuestionKind;
  prompt: string;
  choices: string[];
  answer?: string;
  explanation: string;
}

export interface DiagnosticEvidence {
  questionId: string;
  skill: DiagnosticSkill;
  level: CEFRLevel;
  attempted: boolean;
  correct: boolean;
}

export interface DiagnosticResult {
  answered: number;
  correct: number;
  observedEvidence: DiagnosticEvidence[];
  suggestedLearningLevel?: CEFRLevel;
  weakSkills: DiagnosticSkill[];
  invalidAnswerIds: string[];
  completedAt: string;
  confidence: DiagnosticConfidence;
  limitations: string[];
}

const levels: CEFRLevel[] = ["A0", "A1", "A2", "B1", "B2", "C1", "C2"];

// Two independently scored questions per level create a progression signal rather than an average score.
const rawDiagnosticQuestions: DiagnosticQuestion[] = [
  { id: "diag-a0-grammar", skill: "grammar", level: "A0", kind: "choice", prompt: "Choose the complete sentence.", choices: ["I am a student.", "I student.", "Am student I."], answer: "I am a student.", explanation: "A basic sentence needs a subject and the verb be." },
  { id: "diag-a0-vocabulary", skill: "vocabulary", level: "A0", kind: "choice", prompt: "Choose the word for a place where you live.", choices: ["home", "blue", "run"], answer: "home", explanation: "Home is the place where a person lives." },
  { id: "diag-a1-grammar", skill: "grammar", level: "A1", kind: "choice", prompt: "She ___ to work by bus every day.", choices: ["go", "goes", "going"], answer: "goes", explanation: "Third-person singular present verbs take -s here." },
  { id: "diag-a1-vocabulary", skill: "vocabulary", level: "A1", kind: "choice", prompt: "What does reliable mean?", choices: ["easy to trust", "very expensive", "hard to see"], answer: "easy to trust", explanation: "Reliable describes something or someone that can be trusted." },
  { id: "diag-a2-reading", skill: "reading", level: "A2", kind: "choice", prompt: "If the meeting starts at nine, when should you arrive?", choices: ["After ten", "At or before nine", "Only at noon"], answer: "At or before nine", explanation: "Nine is the meeting start time, so arrive by then." },
  { id: "diag-a2-grammar", skill: "grammar", level: "A2", kind: "choice", prompt: "We ___ dinner when the phone rang.", choices: ["were having", "have", "are have"], answer: "were having", explanation: "Past continuous describes an action in progress when another event happened." },
  { id: "diag-b1-grammar", skill: "grammar", level: "B1", kind: "choice", prompt: "If I had known, I ___ you.", choices: ["would have helped", "will help", "helped"], answer: "would have helped", explanation: "This is a third conditional: if + past perfect, would have + participle." },
  { id: "diag-b1-reading", skill: "reading", level: "B1", kind: "choice", prompt: "The report says the team postponed the launch because testing was incomplete. Why was it postponed?", choices: ["Testing was incomplete", "The team finished early", "The launch was cancelled forever"], answer: "Testing was incomplete", explanation: "Because introduces the reason for the postponement." },
  { id: "diag-b2-vocabulary", skill: "vocabulary", level: "B2", kind: "choice", prompt: "In 'The proposal is feasible', what does feasible mean?", choices: ["possible and practical", "already completed", "politically popular"], answer: "possible and practical", explanation: "Feasible means realistic and capable of being done." },
  { id: "diag-b2-grammar", skill: "grammar", level: "B2", kind: "choice", prompt: "The engineer recommended that the device ___ replaced.", choices: ["be", "is", "was being"], answer: "be", explanation: "Formal mandative subjunctive uses the base form after recommended that." },
  { id: "diag-c1-reading", skill: "reading", level: "C1", kind: "choice", prompt: "The findings are inconclusive most nearly means:", choices: ["They prove the claim", "They do not allow a firm conclusion", "They were collected illegally"], answer: "They do not allow a firm conclusion", explanation: "Inconclusive evidence does not settle a question." },
  { id: "diag-c1-vocabulary", skill: "vocabulary", level: "C1", kind: "choice", prompt: "A nuanced argument is one that:", choices: ["recognizes relevant distinctions", "uses only short words", "avoids all evidence"], answer: "recognizes relevant distinctions", explanation: "Nuanced means showing careful, subtle distinctions." },
  { id: "diag-c2-grammar", skill: "grammar", level: "C2", kind: "choice", prompt: "Choose the most natural formal sentence.", choices: ["Had the risks been disclosed, the board might have reconsidered.", "If the risks disclosed, the board reconsider.", "Had the risks disclose, board might reconsider."], answer: "Had the risks been disclosed, the board might have reconsidered.", explanation: "This uses an inverted third conditional and passive participle accurately." },
  { id: "diag-c2-reading", skill: "reading", level: "C2", kind: "choice", prompt: "The caveat substantially qualifies the conclusion. What does this imply?", choices: ["It limits or makes the conclusion more conditional", "It proves the conclusion without exception", "It removes the conclusion from the report"], answer: "It limits or makes the conclusion more conditional", explanation: "A caveat adds a qualification or limitation." },
  { id: "diag-listening-guided", skill: "listening", level: "B1", kind: "guided", prompt: "Listening check: play a short English clip and write one phrase you heard.", choices: [], explanation: "Listening is not auto-scored because no controlled audio fixture is attached." },
  { id: "diag-writing-guided", skill: "writing", level: "B1", kind: "guided", prompt: "Writing check: describe your learning goal in two English sentences.", choices: [], explanation: "Writing requires a rubric or human review and is not auto-scored." },
  { id: "diag-speaking-guided", skill: "speaking", level: "B1", kind: "guided", prompt: "Speaking check: explain your daily routine aloud for 30 seconds.", choices: [], explanation: "Speaking is not scored without a verified speech assessment path." },
];

/** Deterministically rotates options so the correct answer is not always in the same position. */
export const diagnosticQuestions: DiagnosticQuestion[] = rawDiagnosticQuestions.map((question, index) => {
  if (question.choices.length < 2) return question;
  const offset = index % question.choices.length;
  return { ...question, choices: [...question.choices.slice(offset), ...question.choices.slice(0, offset)] };
});

function hasAttempt(value: string | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

function levelEvidence(evidence: DiagnosticEvidence[], level: CEFRLevel): DiagnosticEvidence[] {
  return evidence.filter((item) => item.level === level);
}

/**
 * Scores only observed choice evidence. A suggested level is the highest fully
 * evidenced level; it is never calculated by averaging level indexes.
 */
export function scoreDiagnostic(answers: Record<string, string>, completedAt = new Date().toISOString()): DiagnosticResult {
  const scoredQuestions = diagnosticQuestions.filter((question) => question.kind === "choice");
  const knownIds = new Set(diagnosticQuestions.map((question) => question.id));
  const invalidAnswerIds = Object.keys(answers).filter((id) => !knownIds.has(id));
  const observedEvidence = diagnosticQuestions.map((question) => {
    const response = answers[question.id];
    return { questionId: question.id, skill: question.skill, level: question.level, attempted: hasAttempt(response), correct: Boolean(question.answer && response === question.answer) };
  });
  const scored = observedEvidence.filter((item) => scoredQuestions.some((question) => question.id === item.questionId) && item.attempted);
  const correct = scored.filter((item) => item.correct).length;
  const weakSkills = [...new Set(scored.filter((item) => !item.correct).map((item) => item.skill))];
  let suggestedLearningLevel: CEFRLevel | undefined;
  for (const level of levels) {
    const evidence = levelEvidence(scored, level);
    if (evidence.length < 2 || evidence.some((item) => !item.correct)) break;
    suggestedLearningLevel = level;
  }
  const confidence: DiagnosticConfidence = scored.length === 0 ? "insufficient" : scored.length < 6 || invalidAnswerIds.length > 0 ? "limited" : "moderate";
  const limitations = ["This is a local placement signal, not a CEFR certification.", "A level is suggested only when every lower level has two correct answers.", "Listening, writing, and speaking prompts require a separate verified assessment."];
  if (invalidAnswerIds.length > 0) limitations.push("Unknown answer IDs were ignored as inconsistent evidence.");
  return { answered: observedEvidence.filter((item) => item.attempted).length, correct, observedEvidence, suggestedLearningLevel, weakSkills, invalidAnswerIds, completedAt, confidence, limitations };
}
