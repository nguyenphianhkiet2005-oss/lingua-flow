import type { ReviewEvent } from "../../app/lib/demoData";
import type { LearningSession } from "../../app/lib/demoData";

export type Achievement = { id: string; title: string; description: string; unlocked: boolean };

function dayKey(value: string): string { return value.slice(0, 10); }

export function calculateXp(events: readonly ReviewEvent[], sessions: readonly LearningSession[]): number {
  const reviewXp = events.reduce((total, event) => total + (event.rating === "easy" ? 12 : event.rating === "good" ? 10 : event.rating === "hard" ? 6 : 3), 0);
  const learningXp = sessions.filter((session) => !session.isSample).reduce((total, session) => total + Math.min(50, Math.max(0, session.durationMinutes)) + session.wordsLearned * 2, 0);
  return reviewXp + learningXp;
}

export function calculateStreak(events: readonly ReviewEvent[], sessions: readonly LearningSession[]): number {
  const days = new Set([...events.map((event) => dayKey(event.reviewedAt)), ...sessions.filter((session) => !session.isSample && session.startedAt).map((session) => dayKey(session.startedAt as string))]);
  const cursor = new Date();
  let streak = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) { streak += 1; cursor.setUTCDate(cursor.getUTCDate() - 1); }
  return streak;
}

export function getAchievements(events: readonly ReviewEvent[], sessions: readonly LearningSession[]): Achievement[] {
  const xp = calculateXp(events, sessions);
  const uniqueDays = new Set(events.map((event) => dayKey(event.reviewedAt))).size;
  return [
    { id: "first-review", title: "First review", description: "Complete your first review.", unlocked: events.length > 0 },
    { id: "ten-reviews", title: "Review rhythm", description: "Complete ten reviews.", unlocked: events.length >= 10 },
    { id: "five-learning-days", title: "Five-day learner", description: "Study or review on five different days.", unlocked: uniqueDays >= 5 },
    { id: "two-hundred-xp", title: "Momentum", description: "Earn 200 XP from real learning activity.", unlocked: xp >= 200 },
  ];
}
