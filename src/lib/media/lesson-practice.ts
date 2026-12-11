import type { SubtitleCue } from "./subtitles";

export type LessonExercise = {
  term: string;
  question: string;
  cue: SubtitleCue;
};

export function buildLessonPractice(cues: readonly SubtitleCue[], keywords: readonly string[]): LessonExercise[] {
  const available = new Map(keywords.filter((word) => /^\p{L}{4,}$/u.test(word)).map((word) => [word.toLowerCase(), word]));
  const used = new Set<string>();
  const exercises: LessonExercise[] = [];

  for (const cue of cues) {
    const text = cue.normalizedText.trim();
    if (text.length < 18 || text.length > 160 || /^\[[^\]]+\]$/.test(text)) continue;
    for (const match of text.matchAll(/\p{L}+/gu)) {
      const key = match[0].toLowerCase();
      const term = available.get(key);
      if (!term || used.has(key)) continue;
      const question = text.slice(0, match.index) + "____" + text.slice(match.index + match[0].length);
      exercises.push({ term, question, cue });
      used.add(key);
      break;
    }
    if (exercises.length === 5) break;
  }
  return exercises;
}
