import assert from "node:assert/strict";
import test from "node:test";
import { calculateRecallRate, calculateReviewStreak, getReviewsOnDay } from "../src/lib/learning/metrics.ts";

const events = [
  { reviewedAt: "2026-12-07T10:00:00.000Z", rating: "good" as const },
  { reviewedAt: "2026-12-08T10:00:00.000Z", rating: "again" as const },
  { reviewedAt: "2026-12-08T11:00:00.000Z", rating: "easy" as const },
  { reviewedAt: "2026-12-09T10:00:00.000Z", rating: "hard" as const },
];

test("dashboard metrics count reviews and calculate recall", () => {
  assert.equal(getReviewsOnDay(events, new Date("2026-12-08T23:00:00.000Z")), 2);
  assert.equal(calculateRecallRate(events), 75);
});

test("review streak uses consecutive review activity days", () => {
  assert.equal(calculateReviewStreak(events, new Date("2026-12-09T18:00:00.000Z")), 3);
  assert.equal(calculateReviewStreak(events, new Date("2026-12-12T18:00:00.000Z")), 0);
});
