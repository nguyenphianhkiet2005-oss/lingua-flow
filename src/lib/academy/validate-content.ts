import type { Course, Lesson } from "../content/types";

export interface ContentValidationResult { valid: boolean; errors: string[]; }

export function validateCatalogContent(courses: readonly Course[], lessons: readonly Lesson[]): ContentValidationResult {
  const errors: string[] = [];
  const courseIds = new Set<string>();
  const lessonIds = new Set<string>();
  for (const course of courses) {
    if (courseIds.has(course.id)) errors.push("Duplicate course ID: " + course.id);
    courseIds.add(course.id);
    for (const unit of course.units) {
      if (unit.courseId !== course.id) errors.push("Broken unit relationship: " + unit.id);
      for (const lesson of unit.lessons) {
        if (lessonIds.has(lesson.id)) errors.push("Duplicate lesson ID: " + lesson.id);
        lessonIds.add(lesson.id);
        if (lesson.level && course.levelRange && !course.levelRange.includes(lesson.level)) errors.push("Lesson level is outside course range: " + lesson.id);
        if (!lesson.languageObjectives.length) errors.push("Lesson has no language objective: " + lesson.id);
        const objectiveIds = new Set([...lesson.languageObjectives, ...lesson.subjectObjectives].map((objective) => objective.id));
        for (const exercise of lesson.exercises) {
          if (!exercise.objectiveIds?.length || exercise.objectiveIds.some((id) => !objectiveIds.has(id))) errors.push("Exercise objective reference is invalid: " + exercise.id);
          if (!exercise.explanation.trim()) errors.push("Exercise explanation is missing: " + exercise.id);
          if (!exercise.answer.trim()) errors.push("Exercise answer is missing: " + exercise.id);
        }
      }
    }
  }
  for (const lesson of lessons) if (!lessonIds.has(lesson.id)) errors.push("Lesson is not reachable from a course: " + lesson.id);
  return { valid: errors.length === 0, errors };
}
