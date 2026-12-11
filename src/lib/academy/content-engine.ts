import type { CEFRLevel, Lesson, LearningSystem } from "../content/types";
import { createDraftLesson, type Topic } from "./catalog";

export type ContentSeed = Omit<Topic, "id" | "level" | "system"> & { slug: string };

/**
 * Deterministic content factory. It creates review-gated lesson records from
 * explicit editorial seeds; it never publishes generated content and never
 * claims that templates are a substitute for human curriculum review.
 */
export function generateDraftLessons(seed: ContentSeed, levels: CEFRLevel[], system: LearningSystem): Lesson[] {
  return levels.map((level) => createDraftLesson({
    ...seed,
    id: `${seed.slug}-${level.toLowerCase()}`,
    title: `${seed.title} · ${level}`,
    level,
    system,
  }));
}

export function generateLessonBatch(seeds: ContentSeed[], levels: CEFRLevel[], system: LearningSystem): Lesson[] {
  return seeds.flatMap((seed) => generateDraftLessons(seed, levels, system));
}

export const generalEnglishExpansionSeeds: ContentSeed[] = [
  { slug: "clear-speaking", title: "Clear Speaking", subject: "General English", passage: "A clear speaker uses short ideas, useful examples, and a calm pace so that other people can follow the message.", vocabulary: "A message is information shared with another person.", concept: "Clear communication connects an idea with an audience.", },
  { slug: "learning-strategies", title: "Learning Strategies", subject: "General English", passage: "A learner can remember more by reviewing a small amount regularly and using new words in meaningful sentences.", vocabulary: "Regular means happening repeatedly at expected times.", concept: "Small, repeated actions can support long-term learning.", },
  { slug: "community-life", title: "Community Life", subject: "General English", passage: "People improve a community when they listen to different experiences and take part in practical local decisions.", vocabulary: "An experience is something that happens to or is done by a person.", concept: "Listening and participation help people cooperate.", },
  { slug: "media-literacy", title: "Media Literacy", subject: "General English", passage: "Before sharing a claim, a careful reader checks its source, date, evidence, and wording.", vocabulary: "Evidence is information that supports or challenges a claim.", concept: "Checking evidence helps separate information from assumption.", },
  { slug: "workplace-conversations", title: "Workplace Conversations", subject: "General English", passage: "In a useful meeting, participants clarify the goal, ask respectful questions, and record the next action.", vocabulary: "A participant is a person who takes part in an activity.", concept: "A shared goal makes a conversation easier to act on.", },
];

export function getGeneralEnglishExpansion(): Lesson[] {
  return generateLessonBatch(generalEnglishExpansionSeeds, ["A0", "A1", "A2", "B1", "B2", "C1", "C2"], "general_english");
}
