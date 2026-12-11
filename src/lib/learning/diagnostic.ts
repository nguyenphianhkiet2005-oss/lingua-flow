import type { CEFRLevel } from "../content/types.ts";

export type DiagnosticSkill = "grammar" | "vocabulary" | "reading";
export interface DiagnosticQuestion { id: string; skill: DiagnosticSkill; prompt: string; choices: string[]; answer: string; }
export interface DiagnosticResult { answered: number; correct: number; observedLevel: CEFRLevel; weakSkills: DiagnosticSkill[]; completedAt: string; confidence: "limited"; }

export const diagnosticQuestions: DiagnosticQuestion[] = [
  { id: "diag-grammar-1", skill: "grammar", prompt: "She ___ to work by bus every day.", choices: ["go", "goes", "going"], answer: "goes" },
  { id: "diag-vocabulary-1", skill: "vocabulary", prompt: "What does “reliable” mean?", choices: ["easy to trust", "very expensive", "hard to see"], answer: "easy to trust" },
  { id: "diag-reading-1", skill: "reading", prompt: "If the meeting starts at nine, when should you arrive?", choices: ["After ten", "At or before nine", "Only at noon"], answer: "At or before nine" },
];

export function scoreDiagnostic(answers: Record<string, string>, completedAt = new Date().toISOString()): DiagnosticResult {
  const answered = diagnosticQuestions.filter((question) => answers[question.id] !== undefined);
  const correct = answered.filter((question) => answers[question.id] === question.answer).length;
  const weakSkills = diagnosticQuestions.filter((question) => answers[question.id] !== question.answer).map((question) => question.skill);
  const observedLevel: CEFRLevel = correct === 0 ? "A0" : correct === 1 ? "A1" : correct === 2 ? "A2" : "B1";
  return { answered: answered.length, correct, observedLevel, weakSkills: [...new Set(weakSkills)], completedAt, confidence: "limited" };
}
