import type { ContentPassport, Lesson, SourceReference } from "./types";

export interface PublicationGateResult {
  publishable: boolean;
  errors: string[];
  warnings: string[];
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function validateSource(source: SourceReference, errors: string[]): void {
  if (!source.url || !isHttpUrl(source.url)) errors.push(`Source ${source.id} must have a valid HTTP(S) URL.`);
  if (!source.title.trim() || !source.publisher.trim()) errors.push(`Source ${source.id} must identify its title and publisher.`);
  if (!source.rightsStatement.trim()) errors.push(`Source ${source.id} must document rights information.`);
  if (source.license && !source.license.spdxId.trim()) errors.push(`Source ${source.id} has incomplete license metadata.`);
}

export function validateContentPassport(passport: ContentPassport): PublicationGateResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!passport.id || !passport.contentId) errors.push("Content Passport requires stable id and contentId.");
  if (passport.status !== "approved") errors.push("Content Passport must be approved before publication.");
  if (passport.sourceReferences.length === 0) errors.push("Content Passport requires at least one source reference.");
  passport.sourceReferences.forEach((source) => validateSource(source, errors));
  if (!passport.rightsGranted.trim()) errors.push("Content Passport must document the rights granted.");
  if (!passport.reviewerId || !passport.reviewedAt) errors.push("Publication requires reviewer approval and review timestamp.");
  if (passport.aiGeneratedSuggestion) errors.push("AI-generated suggestions are not legal clearance.");
  if (!passport.attributionText) warnings.push("No attribution text is recorded; confirm that attribution is not required.");
  return { publishable: errors.length === 0, errors, warnings };
}

export function validateLessonForPublication(lesson: Lesson): PublicationGateResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!lesson.id || lesson.version < 1) errors.push("Lesson requires a stable id and positive version.");
  if (!lesson.title.trim() || !lesson.subject.trim()) errors.push("Lesson requires title and subject.");
  if (!Number.isInteger(lesson.estimatedMinutes) || lesson.estimatedMinutes <= 0) errors.push("Lesson duration must be a positive whole number.");
  if (!lesson.originalContent.trim()) errors.push("Lesson must contain original educational content.");
  if (lesson.languageObjectives.length === 0) errors.push("Lesson requires language learning objectives.");
  if (lesson.subjectObjectives.length === 0) errors.push("Lesson requires subject learning objectives.");
  if (lesson.exercises.length === 0) errors.push("Lesson requires at least one exercise.");
  if (lesson.reviewStatus !== "approved") errors.push("Lesson reviewStatus must be approved before publication.");
  const passport = validateContentPassport(lesson.contentPassport);
  errors.push(...passport.errors);
  warnings.push(...passport.warnings);
  if (lesson.sourceReferences.length === 0) errors.push("Lesson requires source references.");
  lesson.sourceReferences.forEach((source) => validateSource(source, errors));
  return { publishable: errors.length === 0, errors, warnings };
}

export function getPublishedLessons(lessons: Lesson[]): Lesson[] {
  return lessons.filter((lesson) => validateLessonForPublication(lesson).publishable);
}
