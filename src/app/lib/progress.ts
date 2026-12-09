import type { LearningSession } from "./demoData";

function dayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function shiftDay(date: Date, amount: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

export function calculateCurrentStreak(sessions: LearningSession[], now?: Date): number {
  const currentTime = now ?? new Date();
  const activeDays = new Set(
    sessions
      .filter((session) => !session.isSample && session.startedAt)
      .map((session) => dayKey(new Date(session.startedAt as string))),
  );
  if (!activeDays.size) return 0;
  const today = dayKey(currentTime);
  const yesterday = dayKey(shiftDay(currentTime, -1));
  let cursor = activeDays.has(today) ? currentTime : activeDays.has(yesterday) ? shiftDay(currentTime, -1) : null;
  if (!cursor) return 0;
  let streak = 0;
  while (activeDays.has(dayKey(cursor))) {
    streak += 1;
    cursor = shiftDay(cursor, -1);
  }
  return streak;
}

export function getRecentActivityMinutes(sessions: LearningSession[], now?: Date, days = 7): number[] {
  const currentTime = now ?? new Date();
  const values = Array(days).fill(0) as number[];
  const start = shiftDay(currentTime, -(days - 1));
  for (const session of sessions) {
    if (session.isSample || !session.startedAt) continue;
    const date = new Date(session.startedAt);
    const difference = Math.floor((new Date(dayKey(date)).getTime() - new Date(dayKey(start)).getTime()) / 86400000);
    if (difference >= 0 && difference < days) values[difference] += session.durationMinutes;
  }
  return values;
}
