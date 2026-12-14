import type { Exercise, Lesson } from "../content/types";
import { assessDualMastery, isValidExerciseAnswer, type DualMasteryAssessment } from "../content/dual-mastery.ts";

export type AttemptStatus = "not_started" | "in_progress" | "submitted" | "reviewing";
export interface LessonAttempt {
  id: string;
  lessonId?: string;
  lessonVersion?: number;
  reflection?: string;
  assessment?: DualMasteryAssessment;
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

export function createLessonAttempt(id: string, lesson?: Lesson): LessonAttempt {
  return { id, lessonId: lesson?.id, lessonVersion: lesson?.version, status: "in_progress", answers: {}, completion: 0, attempted: 0, correct: 0, languageScore: 0, subjectScore: 0 };
}

export function recordAttemptAnswer(attempt: LessonAttempt, exercise: Exercise, answer: string, totalExercises: number): LessonAttempt {
  if (attempt.status === "submitted" || attempt.status === "reviewing") return attempt;
  const answers = { ...attempt.answers, [exercise.id]: isValidExerciseAnswer(exercise, answer) ? answer : "" };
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

/** Assess against the actual lesson, never against a caller-supplied completion percentage. */
export function assessLessonAttempt(attempt: LessonAttempt, lesson: Lesson): DualMasteryAssessment {
  return assessDualMastery(lesson, Object.entries(attempt.answers).map(([exerciseId, answer]) => ({ exerciseId, answer, attemptId: attempt.id })));
}

export function submitUnifiedAttempt(attempt: LessonAttempt, lesson: Lesson): LessonAttempt {
  if (attempt.status === "submitted" || attempt.status === "reviewing") return attempt;
  if (attempt.lessonId !== lesson.id || attempt.lessonVersion !== lesson.version) throw new Error("Attempt belongs to a different lesson or version.");
  const assessment = assessLessonAttempt(attempt, lesson);
  if (assessment.completion !== 100 || !assessment.answeredExerciseIds.length) throw new Error("Cannot submit an incomplete attempt.");
  return { ...attempt, status: "submitted", submittedAt: new Date().toISOString(), assessment, completion: assessment.completion, attempted: assessment.language.attempted + assessment.subject.attempted, correct: assessment.language.correct + assessment.subject.correct, languageScore: assessment.language.score ?? 0, subjectScore: assessment.subject.score ?? 0 };
}
