import type { SubtitleCue } from "./subtitles";

export type LessonOverview = {
  keywords: string[];
  excerpt: string;
};

const commonWords = new Set("about after also because before could first going gonna have into just know like many more most much only other over really right said some take than that them then there these they thing think this those time very want were what when where which while will with would yeah your".split(" "));

export function buildLessonOverview(cues: readonly SubtitleCue[], language?: string): LessonOverview {
  const words = (text: string) => text.toLowerCase().match(/\p{L}{4,}/gu) ?? [];
  const counts = new Map<string, number>();
  if (language === "English") {
    for (const cue of cues) {
      for (const word of new Set(words(cue.text))) {
        if (!commonWords.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1);
      }
    }
  }
  const keywords = [...counts].filter(([, count]) => count > 1)
    .sort((first, second) => second[1] - first[1])
    .slice(0, 5).map(([term]) => term);
  let excerpt = "";
  let highest = 0;
  for (const cue of cues) {
    const text = cue.normalizedText.trim();
    if (!text || /^\[[^\]]+\]$/.test(text)) continue;
    const terms = new Set(words(text));
    const score = 1 + keywords.filter((word) => terms.has(word)).length;
    if (score <= highest) continue;
    highest = score;
    excerpt = text.length <= 240 ? text : text.slice(0, 237) + "…";
  }
  return { keywords, excerpt };
}
