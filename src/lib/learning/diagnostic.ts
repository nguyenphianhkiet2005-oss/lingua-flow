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
  completedAt: string;
  confidence: DiagnosticConfidence;
  limitations: string[];
}

const levels: CEFRLevel[] = ["A0", "A1", "A2", "B1", "B2", "C1", "C2"];

export const diagnosticQuestions: DiagnosticQuestion[] = [
  { id: "diag-grammar-a0", skill: "grammar", level: "A0", kind: "choice", prompt: "Choose the complete sentence.", choices: ["I am a student.", "I student.", "Am student I."], answer: "I am a student.", explanation: "A basic English sentence needs a subject and the verb be." },
  { id: "diag-vocabulary-a1", skill: "vocabulary", level: "A1", kind: "choice", prompt: "What does ‘reliable’ mean?", choices: ["easy to trust", "very expensive", "hard to see"], answer: "easy to trust", explanation: "Reliable describes something or someone that can be trusted to work or behave well." },
  { id: "diag-reading-a2", skill: "reading", level: "A2", kind: "choice", prompt: "If the meeting starts at nine, when should you arrive?", choices: ["After ten", "At or before nine", "Only at noon"], answer: "At or before nine", explanation: "The sentence gives nine o’clock as the start time, so arriving by then is appropriate." },
  { id: "diag-grammar-b1", skill: "grammar", level: "B1", kind: "choice", prompt: "If I had known, I ___ you.", choices: ["would have helped", "will help", "helped"], answer: "would have helped", explanation: "This is a third conditional: if + past perfect, would have + past participle." },
  { id: "diag-vocabulary-b2", skill: "vocabulary", level: "B2", kind: "choice", prompt: "In ‘The proposal is feasible’, what does feasible mean?", choices: ["possible and practical", "already completed", "politically popular"], answer: "possible and practical", explanation: "Feasible means capable of being done successfully or realistically." },
  { id: "diag-reading-c1", skill: "reading", level: "C1", kind: "choice", prompt: "‘The findings are inconclusive’ most nearly means:", choices: ["They prove the claim", "They do not allow a firm conclusion", "They were collected illegally"], answer: "They do not allow a firm conclusion", explanation: "Inconclusive evidence does not settle the question either way." },
  { id: "diag-grammar-c2", skill: "grammar", level: "C2", kind: "choice", prompt: "Choose the most natural formal sentence.", choices: ["Had the risks been disclosed, the board might have reconsidered.", "If the risks disclosed, the board reconsider.", "Had the risks disclose, board might reconsider."], answer: "Had the risks been disclosed, the board might have reconsidered.", explanation: "This uses an inverted third conditional and a passive participle accurately." },
  { id: "diag-listening-guided", skill: "listening", level: "B1", kind: "guided", prompt: "Listening check: play a short English clip and write one phrase you heard (self-guided).", choices: [], explanation: "Listening is not auto-scored because no controlled audio fixture is attached to this assessment." },
  { id: "diag-writing-guided", skill: "writing", level: "B1", kind: "guided", prompt: "Writing check: describe your learning goal in two English sentences (self-guided).", choices: [], explanation: "Writing needs a rubric or human review; it is not scored automatically." },
  { id: "diag-speaking-guided", skill: "speaking", level: "B1", kind: "guided", prompt: "Speaking check: explain your daily routine aloud for 30 seconds (self-guided).", choices: [], explanation: "Speaking is not scored without a verified speech assessment path." },
];

function levelIndex(level: CEFRLevel) { return levels.indexOf(level); }

export function scoreDiagnostic(answers: Record<string, string>, completedAt = new Date().toISOString()): DiagnosticResult {
  const observedEvidence = diagnosticQuestions.map((question) => {
    const response = answers[question.id];
    const attempted = typeof response === "string" && response.trim().length > 0;
    return { questionId: question.id, skill: question.skill, level: question.level, attempted, correct: Boolean(question.answer && response === question.answer) };
  });
  const scored = observedEvidence.filter((evidence) => evidence.attempted && diagnosticQuestions.find((question) => question.id === evidence.questionId)?.kind === "choice");
  const correct = scored.filter((evidence) => evidence.correct).length;
  const weakSkills = [...new Set(scored.filter((evidence) => !evidence.correct).map((evidence) => evidence.skill))];
  const confidence: DiagnosticConfidence = scored.length < 4 ? "insufficient" : scored.length < 7 ? "limited" : "moderate";
  const suggestedLearningLevel = scored.length >= 6
    ? levels[Math.max(0, Math.min(levels.length - 1, Math.floor((scored.filter((evidence) => evidence.correct).reduce((sum, evidence) => sum + levelIndex(evidence.level), 0) / scored.length) + 1)))]
    : undefined;
  return { answered: observedEvidence.filter((evidence) => evidence.attempted).length, correct, observedEvidence, suggestedLearningLevel, weakSkills, completedAt, confidence, limitations: ["This is a local placement signal, not a CEFR certification.", "Listening, writing, and speaking prompts require a separate verified assessment."] };
}
