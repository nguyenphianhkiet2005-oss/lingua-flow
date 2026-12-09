export type ReviewRating = "again" | "hard" | "good" | "easy";
export type ReviewStatus = "new" | "learning" | "reviewing" | "mastered" | "due" | "overdue" | "upcoming";

export type ReviewHistoryEntry = {
  reviewedAt: string;
  rating: ReviewRating;
  previousIntervalDays: number;
  nextIntervalDays: number;
  isCorrect: boolean;
};

export type ReviewState = {
  status: "new" | "learning" | "reviewing" | "mastered";
  dueAt: string;
  lastReviewedAt?: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  reviewCount: number;
  correctCount: number;
  incorrectCount: number;
  history: ReviewHistoryEntry[];
};

export type ReviewableItem = {
  id: string;
  reviewState?: ReviewState;
};

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

function iso(value: Date): string {
  return value.toISOString();
}

function addMilliseconds(value: Date, milliseconds: number): Date {
  return new Date(value.getTime() + milliseconds);
}

export function createInitialReviewState(now = new Date()): ReviewState {
  return {
    status: "new",
    dueAt: iso(now),
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    reviewCount: 0,
    correctCount: 0,
    incorrectCount: 0,
    history: [],
  };
}

export function recordReview(
  previous: ReviewState | undefined,
  rating: ReviewRating,
  reviewedAt = new Date(),
): ReviewState {
  const state = previous ?? createInitialReviewState(reviewedAt);
  const previousInterval = state.intervalDays;
  const isCorrect = rating !== "again";
  let intervalDays = previousInterval;
  let easeFactor = state.easeFactor;
  let status: ReviewState["status"];

  if (rating === "again") {
    intervalDays = 0;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    status = "learning";
  } else if (rating === "hard") {
    intervalDays = Math.max(1, Math.round(Math.max(1, previousInterval) * 1.2));
    easeFactor = Math.max(1.3, easeFactor - 0.15);
    status = "reviewing";
  } else if (rating === "good") {
    intervalDays = previousInterval <= 0
      ? 1
      : Math.max(1, Math.round(previousInterval * easeFactor));
    status = "reviewing";
  } else {
    intervalDays = previousInterval <= 0
      ? 4
      : Math.max(4, Math.round(previousInterval * easeFactor * 1.3));
    easeFactor += 0.15;
    status = "reviewing";
  }

  if (rating === "easy" && intervalDays >= 30) status = "mastered";
  if (rating === "good" && intervalDays >= 21) status = "mastered";

  const nextDueAt = rating === "again"
    ? addMilliseconds(reviewedAt, 10 * MINUTE_MS)
    : addMilliseconds(reviewedAt, intervalDays * DAY_MS);

  return {
    status,
    dueAt: iso(nextDueAt),
    lastReviewedAt: iso(reviewedAt),
    intervalDays,
    easeFactor,
    repetitions: rating === "again" ? 0 : state.repetitions + 1,
    reviewCount: state.reviewCount + 1,
    correctCount: state.correctCount + (isCorrect ? 1 : 0),
    incorrectCount: state.incorrectCount + (isCorrect ? 0 : 1),
    history: [
      ...state.history,
      {
        reviewedAt: iso(reviewedAt),
        rating,
        previousIntervalDays: previousInterval,
        nextIntervalDays: intervalDays,
        isCorrect,
      },
    ],
  };
}

export function getReviewStatus(state: ReviewState | undefined, now = new Date()): ReviewStatus {
  if (!state || state.reviewCount === 0) return "new";
  const dueAt = new Date(state.dueAt).getTime();
  if (dueAt > now.getTime()) return state.status === "mastered" ? "mastered" : "upcoming";
  const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).getTime();
  return dueAt < startOfToday ? "overdue" : "due";
}

export function getDueItems<T extends ReviewableItem>(items: readonly T[], now = new Date()): T[] {
  return items.filter((item) => {
    const status = getReviewStatus(item.reviewState, now);
    return status === "new" || status === "due" || status === "overdue";
  });
}

export function getUpcomingItems<T extends ReviewableItem>(items: readonly T[], now = new Date()): T[] {
  return items.filter((item) => getReviewStatus(item.reviewState, now) === "upcoming");
}
