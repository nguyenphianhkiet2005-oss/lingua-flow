import type { Exercise, LearnerProgress, Lesson, MasteryEvidence, ObjectiveDomain } from "./types";

export interface DualMasteryResponse {
  exerciseId: string;
  answer: string;
  answeredAt?: string;
}

export interface DualMasteryAssessment {
  language: { correct: number; attempted: number; score: number; evidence: MasteryEvidence[] };
  subject: { correct: number; attempted: number; score: number; evidence: MasteryEvidence[] };
  answeredExerciseIds: string[];
}

function score(correct: number, attempted: number): number {
  return attempted === 0 ? 0 : Math.round((correct / attempted) * 100);
}

function assessDomain(lesson: Lesson, responses: DualMasteryResponse[], domain: ObjectiveDomain) {
  const exercises = lesson.exercises.filter((exercise) => exercise.domain === domain);
  const answers = new Map(responses.map((response) => [response.exerciseId, response.answer.trim().toLowerCase()]));
  const attempted = exercises.filter((exercise) => answers.has(exercise.id));
  const correct = attempted.filter((exercise) => answers.get(exercise.id) === exercise.answer.trim().toLowerCase()).length;
  const objectives = domain === "language" ? lesson.languageObjectives : lesson.subjectObjectives;
  const evidence = objectives.map((objective) => ({
    objectiveId: objective.id,
    domain,
    exerciseIds: attempted.map((exercise) => exercise.id),
    correct,
    attempted: attempted.length,
    observedAt: new Date().toISOString(),
  }));
  return { correct, attempted: attempted.length, score: score(correct, attempted.length), evidence };
}

export function assessDualMastery(lesson: Lesson, responses: DualMasteryResponse[]): DualMasteryAssessment {
  const language = assessDomain(lesson, responses, "language");
  const subject = assessDomain(lesson, responses, "subject");
  return { language, subject, answeredExerciseIds: responses.map((response) => response.exerciseId) };
}

export function createDualMasteryPrototypeLesson(): Lesson {
  const source = { id: "lf-original-001", url: "https://linguaflow.example.org/original/clean-energy", title: "LinguaFlow original lesson draft", publisher: "LinguaFlow contributors", accessedAt: "2026-12-10", rightsStatement: "Original LinguaFlow educational content; pending maintainer review." };
  return {
    id: "prototype-clean-energy-001",
    version: 1,
    title: "Clean Energy in Everyday Life",
    subject: "Environmental science",
    difficulty: "beginner",
    estimatedMinutes: 8,
    languageObjectives: [{ id: "lang-vocab-001", language: "en", skill: "vocabulary", description: "Understand key clean-energy terms.", evidence: "Answer the language question using the target terms." }],
    subjectObjectives: [{ id: "subject-cause-001", subject: "Environmental science", description: "Identify one benefit of renewable energy.", evidence: "Answer the subject question with a supported benefit." }],
    originalContent: "Renewable energy comes from sources that naturally replenish, such as sunlight and wind. Using these sources can reduce dependence on finite fuels.",
    exercises: [
      { id: "lang-ex-001", domain: "language", prompt: "What does renewable mean in this lesson?", type: "multiple_choice", choices: ["Able to be replaced naturally", "Used only once", "Found underground"], answer: "Able to be replaced naturally", explanation: "Renewable describes a resource that is naturally replenished." },
      { id: "subject-ex-001", domain: "subject", prompt: "Which benefit is stated in the lesson?", type: "multiple_choice", choices: ["It reduces dependence on finite fuels", "It stops all weather changes", "It requires no equipment"], answer: "It reduces dependence on finite fuels", explanation: "The lesson states that renewable sources can reduce dependence on finite fuels." },
    ],
    sourceReferences: [source],
    contentPassport: { id: "passport-prototype-clean-energy-001", contentId: "prototype-clean-energy-001", status: "pending_review", sourceReferences: [source], rightsGranted: "Original draft; not approved for publication.", aiGeneratedSuggestion: false },
    reviewStatus: "pending_review",
  };
}

export function updateLocalPrototypeProgress(progress: LearnerProgress, assessment: DualMasteryAssessment): LearnerProgress {
  return { ...progress, updatedAt: new Date().toISOString(), masteryEvidence: [...progress.masteryEvidence, ...assessment.language.evidence, ...assessment.subject.evidence], completedExerciseIds: Array.from(new Set([...progress.completedExerciseIds, ...assessment.answeredExerciseIds])) };
}

export function isCorrectResponse(exercise: Exercise, response: DualMasteryResponse): boolean {
  return exercise.answer.trim().toLowerCase() === response.answer.trim().toLowerCase();
}
