import { validateLessonForPublication, type PublicationGateResult } from "./copyright-guard.ts";
import type { ContentReviewStatus, Lesson } from "./types.ts";

export interface LocalReviewRecord {
  lessonId: string;
  decision: ContentReviewStatus;
  reviewerId: string;
  notes: string;
  reviewedAt: string;
}

export function inspectLessonForReview(lesson: Lesson): PublicationGateResult {
  return validateLessonForPublication(lesson);
}

export function applyLocalReviewDecision(lesson: Lesson, record: LocalReviewRecord): Lesson {
  if (record.lessonId !== lesson.id) throw new Error("Review record does not match the lesson.");
  if (!record.reviewerId.trim()) throw new Error("A reviewer id is required.");
  if (record.decision === "approved" && !inspectLessonForReview(lesson).publishable) {
    throw new Error("This lesson cannot be approved until every publication gate passes.");
  }
  return {
    ...lesson,
    reviewStatus: record.decision,
    contentPassport: { ...lesson.contentPassport, status: record.decision, reviewerId: record.reviewerId, reviewedAt: record.reviewedAt, reviewNotes: record.notes },
  };
}
