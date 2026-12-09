import assert from "node:assert/strict";
import test from "node:test";
import {
  createInitialReviewState,
  getDueItems,
  getReviewStatus,
  getUpcomingItems,
  recordReview,
} from "../src/lib/learning/scheduling.ts";

const reference = new Date("2026-12-09T12:00:00.000Z");

test("new items are immediately due and have a clean review state", () => {
  const state = createInitialReviewState(reference);
  assert.equal(state.status, "new");
  assert.equal(state.dueAt, reference.toISOString());
  assert.equal(getReviewStatus(state, reference), "new");
});

test("again schedules a short learning interval and records a failure", () => {
  const state = recordReview(createInitialReviewState(reference), "again", reference);
  assert.equal(state.status, "learning");
  assert.equal(state.intervalDays, 0);
  assert.equal(state.incorrectCount, 1);
  assert.equal(state.correctCount, 0);
  assert.equal(state.dueAt, "2026-12-09T12:10:00.000Z");
});

test("hard, good, and easy increase intervals deterministically", () => {
  const initial = createInitialReviewState(reference);
  const hard = recordReview(initial, "hard", reference);
  const good = recordReview(hard, "good", new Date("2026-12-10T12:00:00.000Z"));
  const easy = recordReview(good, "easy", new Date("2026-12-11T12:00:00.000Z"));
  assert.equal(hard.intervalDays, 1);
  assert.equal(good.intervalDays, 2);
  assert.equal(easy.intervalDays, 6);
  assert.equal(easy.correctCount, 3);
  assert.equal(easy.incorrectCount, 0);
});

test("due, overdue, and upcoming queues use the supplied reference date", () => {
  const newItem = { id: "new" };
  const overdueState = recordReview(createInitialReviewState(reference), "good", reference);
  const upcomingState = recordReview(createInitialReviewState(reference), "easy", reference);
  const items = [
    newItem,
    { id: "overdue", reviewState: overdueState },
    { id: "upcoming", reviewState: upcomingState },
  ];
  const overdueReference = new Date("2026-12-11T12:00:00.000Z");
  assert.equal(getReviewStatus(overdueState, overdueReference), "overdue");
  assert.equal(getReviewStatus(upcomingState, reference), "upcoming");
  assert.deepEqual(getDueItems(items, overdueReference).map((item) => item.id), ["new", "overdue"]);
  assert.deepEqual(getUpcomingItems(items, reference).map((item) => item.id), ["overdue", "upcoming"]);
});

test("review history preserves every rating and date boundary", () => {
  const first = recordReview(undefined, "good", new Date("2026-12-09T23:59:59.000Z"));
  const second = recordReview(first, "again", new Date("2026-12-10T00:00:00.000Z"));
  assert.equal(second.history.length, 2);
  assert.equal(second.history[1].rating, "again");
  assert.equal(getReviewStatus(first, new Date("2026-12-11T00:00:00.000Z")), "overdue");
});
