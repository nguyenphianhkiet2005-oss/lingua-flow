import { getReviewStatus, type ReviewState, type ReviewableItem } from "./scheduling.ts";

export type ReviewMetricEvent = { reviewedAt: string; rating: "again" | "hard" | "good" | "easy" };

function dayKey(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

export function getReviewsOnDay(events: readonly ReviewMetricEvent[], date = new Date()): number {
  const target = dayKey(date);
  return events.filter((event) => dayKey(new Date(event.reviewedAt)) === target).length;
}

export function calculateReviewStreak(events: readonly ReviewMetricEvent[], now = new Date()): number {
  const activeDays = new Set(events.map((event) => dayKey(new Date(event.reviewedAt))));
  if (!activeDays.size) return 0;
  const cursor = new Date(now);
  if (!activeDays.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  if (!activeDays.has(dayKey(cursor))) return 0;
  let streak = 0;
  while (activeDays.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function calculateRecallRate(events: readonly ReviewMetricEvent[]): number {
  if (!events.length) return 0;
  return Math.round(events.filter((event) => event.rating !== "again").length / events.length * 100);
}

export function countReviewStatuses(items: readonly ReviewableItem[], now = new Date()): Record<string, number> {
  return items.reduce<Record<string, number>>((counts, item) => {
    const status = getReviewStatus(item.reviewState, now);
    counts[status] = (counts[status] ?? 0) + 1;
    return counts;
  }, {});
}

export function countItemsWithReviews(states: readonly (ReviewState | undefined)[]): number {
  return states.filter((state) => Boolean(state?.reviewCount)).length;
}
