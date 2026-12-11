import { validateLessonForPublication, type PublicationGateResult } from "./copyright-guard.ts";
import type { ContentReviewStatus, Lesson } from "./types.ts";

export type ReviewContext = "founder_preview";

export interface LocalReviewRecord {
  lessonId: string;
  previousStatus: ContentReviewStatus;
  decision: ContentReviewStatus;
  reviewerId: string;
  reviewContext: ReviewContext;
  notes: string;
  reviewedAt: string;
}

const allowedTransitions: Record<ContentReviewStatus, ContentReviewStatus[]> = {
  pending_review: ["approved", "rejected", "withdrawn"],
  rejected: ["pending_review", "withdrawn"],
  withdrawn: ["pending_review"],
  approved: ["withdrawn"],
};
const PRE_REVIEW_TIMESTAMP = "1970-01-01T00:00:00.000Z";

function isValidReviewDate(value: string): boolean {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && timestamp <= Date.now() + 5 * 60 * 1000;
}

function candidateWithReview(lesson: Lesson, record: LocalReviewRecord): Lesson {
  return { ...lesson, reviewStatus: record.decision, contentPassport: { ...lesson.contentPassport, status: record.decision, reviewerId: record.reviewerId, reviewedAt: record.reviewedAt, reviewNotes: record.notes } };
}

export function inspectLessonForReview(lesson: Lesson): PublicationGateResult {
  const preReviewedCandidate = candidateWithReview(lesson, { lessonId: lesson.id, previousStatus: lesson.reviewStatus, decision: "approved", reviewerId: "pre-review-placeholder", reviewContext: "founder_preview", notes: "pre-review validation only", reviewedAt: PRE_REVIEW_TIMESTAMP });
  return validateLessonForPublication(preReviewedCandidate);
}

export function validateReviewedCandidate(lesson: Lesson, record: LocalReviewRecord): PublicationGateResult {
  return validateLessonForPublication(candidateWithReview(lesson, record));
}

export function applyLocalReviewDecision(lesson: Lesson, record: LocalReviewRecord): Lesson {
  if (record.lessonId !== lesson.id) throw new Error("Review record does not match the lesson.");
  if (record.previousStatus !== lesson.reviewStatus) throw new Error("Review record is stale; reload the lesson before deciding again.");
  if (record.reviewContext !== "founder_preview") throw new Error("This review tool is limited to founder preview context.");
  if (!record.reviewerId.trim()) throw new Error("A reviewer label is required; it is not authorization.");
  if (!record.notes.trim()) throw new Error("Review notes are required.");
  if (!isValidReviewDate(record.reviewedAt)) throw new Error("Review date is invalid or in the future.");
  if (!allowedTransitions[lesson.reviewStatus].includes(record.decision)) throw new Error(`Invalid review transition from ${lesson.reviewStatus} to ${record.decision}.`);
  if (record.decision === "approved" && !validateReviewedCandidate(lesson, record).publishable) throw new Error("This lesson cannot be approved until every publication gate passes.");
  return candidateWithReview(lesson, record);
}
