import type { Exercise, LearnerProgress, Lesson, MasteryEvidence, ObjectiveDomain } from "./types";

export interface DualMasteryResponse { exerciseId: string; answer: string; answeredAt?: string; attemptId?: string; }
export interface DomainAssessment { correct: number; attempted: number; score: number | undefined; evidence: MasteryEvidence[]; }
export interface DualMasteryAssessment {
  language: DomainAssessment;
  subject: DomainAssessment;
  answeredExerciseIds: string[];
  completion: number;
  evidenceCoverage: number;
  confidence: "insufficient" | "limited" | "moderate" | "strong";
  warnings: string[];
}

function normalize(value: string) { return value.trim().toLocaleLowerCase().replace(/[.,!?;:]+$/g, ""); }
function acceptedAnswers(exercise: Exercise) { return [exercise.answer, ...(exercise.acceptedAnswers ?? [])].map(normalize); }
export function isValidExerciseAnswer(exercise: Exercise, answer: string): boolean {
  if (!normalize(answer)) return false;
  if (exercise.type === "multiple_choice" || exercise.type === "true_false") {
    return (exercise.choices ?? []).some((choice) => normalize(choice) === normalize(answer));
  }
  return true;
}
function isCorrect(exercise: Exercise, answer: string) {
  return isValidExerciseAnswer(exercise, answer) && acceptedAnswers(exercise).includes(normalize(answer));
}
function confidence(attempted: number, coverage: number): DualMasteryAssessment["confidence"] {
  if (!attempted) return "insufficient";
  if (attempted < 2 || coverage < 0.5) return "limited";
  if (attempted < 5 || coverage < 1) return "moderate";
  return "strong";
}

function assessDomain(lesson: Lesson, responses: DualMasteryResponse[], domain: ObjectiveDomain): DomainAssessment {
  const exercises = lesson.exercises.filter((exercise) => exercise.domain === domain);
  const responseMap = new Map<string, DualMasteryResponse>();
  for (const response of responses) if (!responseMap.has(response.exerciseId)) responseMap.set(response.exerciseId, response);
  const attempted = exercises.filter((exercise) => responseMap.has(exercise.id) && normalize(responseMap.get(exercise.id)?.answer ?? ""));
  const correct = attempted.filter((exercise) => isCorrect(exercise, responseMap.get(exercise.id)?.answer ?? "")).length;
  const objectives = domain === "language" ? lesson.languageObjectives : lesson.subjectObjectives;
  const applicable = new Set(objectives.map((objective) => objective.id));
  const evidence = objectives.flatMap((objective) => {
    const linked = attempted.filter((exercise) => (exercise.objectiveIds ?? []).includes(objective.id));
    if (!linked.length) return [];
    const objectiveCorrect = linked.filter((exercise) => isCorrect(exercise, responseMap.get(exercise.id)?.answer ?? "")).length;
    return [{ objectiveId: objective.id, domain, exerciseIds: linked.map((exercise) => exercise.id), correct: objectiveCorrect, attempted: linked.length, observedAt: new Date().toISOString(), evidenceCoverage: applicable.size ? 1 / applicable.size : 0 }];
  });
  return { correct, attempted: attempted.length, score: attempted.length ? Math.round(correct / attempted.length * 100) : undefined, evidence };
}

export function assessDualMastery(lesson: Lesson, responses: DualMasteryResponse[]): DualMasteryAssessment {
  const validResponses = responses.filter((response) => {
    const exercise = lesson.exercises.find((item) => item.id === response.exerciseId);
    return exercise !== undefined && isValidExerciseAnswer(exercise, response.answer);
  });
  const uniqueResponses = validResponses.filter((response, index) => validResponses.findIndex((candidate) => candidate.exerciseId === response.exerciseId) === index);
  const language = assessDomain(lesson, uniqueResponses, "language");
  const subject = assessDomain(lesson, uniqueResponses, "subject");
  const required = lesson.exercises.filter((exercise) => exercise.required !== false);
  const completion = required.length ? Math.round(uniqueResponses.filter((response) => required.some((exercise) => exercise.id === response.exerciseId && normalize(response.answer))).length / required.length * 100) : 100;
  const objectiveCount = lesson.languageObjectives.length + lesson.subjectObjectives.length;
  const evidenceCount = new Set([...language.evidence, ...subject.evidence].map((item) => item.objectiveId)).size;
  const coverage = objectiveCount ? evidenceCount / objectiveCount : 0;
  const warnings: string[] = [];
  if (responses.some((response) => !lesson.exercises.some((exercise) => exercise.id === response.exerciseId))) warnings.push("Unknown exercise responses were ignored.");
  if (validResponses.length !== uniqueResponses.length) warnings.push("Duplicate responses were ignored.");
  if (responses.length !== validResponses.length) warnings.push("Invalid or unknown responses were ignored.");
  if (!uniqueResponses.length) warnings.push("Not assessed: no valid responses.");
  if (lesson.subjectObjectives.length === 0) warnings.push("Subject mastery is not applicable to this lesson.");
  return { language, subject, answeredExerciseIds: uniqueResponses.map((response) => response.exerciseId), completion, evidenceCoverage: coverage, confidence: confidence(uniqueResponses.length, coverage) === "strong" ? "moderate" : confidence(uniqueResponses.length, coverage), warnings };
}

export function createDualMasteryPrototypeLesson(): Lesson {
  const source = { id: "lf-original-001", url: "https://linguaflow.example.org/original/clean-energy", title: "LinguaFlow original lesson draft", publisher: "LinguaFlow contributors", accessedAt: "2026-12-10", rightsStatement: "Original draft; pending maintainer review." };
  return { id: "prototype-clean-energy-001", version: 1, title: "Clean Energy in Everyday Life", subject: "Environmental science", difficulty: "beginner", estimatedMinutes: 8, languageObjectives: [{ id: "lang-vocab-001", language: "en", skill: "vocabulary", description: "Understand key clean-energy terms.", evidence: "Answer the language question using the target terms." }], subjectObjectives: [{ id: "subject-cause-001", subject: "Environmental science", description: "Identify one benefit of renewable energy.", evidence: "Answer the subject question with a supported benefit." }], originalContent: "Renewable energy comes from sources that naturally replenish, such as sunlight and wind. Using these sources can reduce dependence on finite fuels.", exercises: [{ id: "lang-ex-001", objectiveIds: ["lang-vocab-001"], domain: "language", prompt: "What does renewable mean in this lesson?", type: "multiple_choice", choices: ["Able to be replaced naturally", "Used only once", "Found underground"], answer: "Able to be replaced naturally", explanation: "Renewable describes a resource that is naturally replenished.", required: true }, { id: "subject-ex-001", objectiveIds: ["subject-cause-001"], domain: "subject", prompt: "Which benefit is stated in the lesson?", type: "multiple_choice", choices: ["It reduces dependence on finite fuels", "It stops all weather changes", "It requires no equipment"], answer: "It reduces dependence on finite fuels", explanation: "The lesson states that renewable sources can reduce dependence on finite fuels.", required: true }], sourceReferences: [source], contentPassport: { id: "passport-prototype-clean-energy-001", contentId: "prototype-clean-energy-001", status: "pending_review", sourceReferences: [source], rightsGranted: "Original draft; not approved for publication.", aiGeneratedSuggestion: false }, reviewStatus: "pending_review" };
}

export function updateLocalPrototypeProgress(progress: LearnerProgress, assessment: DualMasteryAssessment): LearnerProgress {
  return { ...progress, updatedAt: new Date().toISOString(), masteryEvidence: [...progress.masteryEvidence, ...assessment.language.evidence, ...assessment.subject.evidence], completedExerciseIds: Array.from(new Set([...progress.completedExerciseIds, ...assessment.answeredExerciseIds])) };
}

export function isCorrectResponse(exercise: Exercise, response: DualMasteryResponse): boolean { return isCorrect(exercise, response.answer); }
