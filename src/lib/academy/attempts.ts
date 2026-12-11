import type { Exercise } from "../content/types";

export type AttemptStatus = "not_started" | "in_progress" | "submitted" | "reviewing";
export interface LessonAttempt {
  id: string;
  status: AttemptStatus;
  answers: Record<string, string>;
  submittedAt?: string;
  completion: number;
  attempted: number;
  correct: number;
  languageScore: number;
  subjectScore: number;
}

function normalize(value: string | undefined) {
  return (value ?? "").trim().toLocaleLowerCase().replace(/[.,!?;:]+$/g, "");
}

export function createLessonAttempt(id: string): LessonAttempt {
  return { id, status: "in_progress", answers: {}, completion: 0, attempted: 0, correct: 0, languageScore: 0, subjectScore: 0 };
}

export function recordAttemptAnswer(attempt: LessonAttempt, exercise: Exercise, answer: string, totalExercises: number): LessonAttempt {
  const answers = { ...attempt.answers, [exercise.id]: answer };
  const attempted = Object.values(answers).filter((value) => normalize(value)).length;
  return { ...attempt, status: "in_progress", answers, attempted, completion: totalExercises ? Math.round(attempted / totalExercises * 100) : 0 };
}

export function submitLessonAttempt(attempt: LessonAttempt, exercises: Exercise[]): LessonAttempt {
  if (attempt.completion < 100) throw new Error("Cannot submit an incomplete attempt.");
  const language = exercises.filter((exercise) => exercise.domain === "language");
  const subject = exercises.filter((exercise) => exercise.domain === "subject");
  const correct = (items: Exercise[]) => items.filter((exercise) => normalize(attempt.answers[exercise.id]) === normalize(exercise.answer)).length;
  const percentage = (items: Exercise[]) => items.length ? Math.round(correct(items) / items.length * 100) : 0;
  return { ...attempt, status: "submitted", submittedAt: new Date().toISOString(), attempted: exercises.length, correct: correct(exercises), completion: 100, languageScore: percentage(language), subjectScore: percentage(subject) };
}
