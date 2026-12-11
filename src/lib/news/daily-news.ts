import type { CEFRLevel } from "../content/types.ts";

export type NewsReviewStatus = "pending_review" | "approved" | "rejected" | "withdrawn";

export interface DailyNewsDraft {
  id: string;
  headline: string;
  subject: string;
  eventDate: string;
  updatedAt: string;
  sourceName: string;
  sourceUrl: string;
  rightsNote: string;
  status: NewsReviewStatus;
  englishByLevel: Partial<Record<CEFRLevel, string>>;
  vietnameseExplanation: string;
  vocabulary: Array<{ term: string; meaning: string }>;
  grammar: string[];
  quiz: Array<{ question: string; answer: string; domain: "language" | "subject" }>;
  whyItMatters: string;
}

export interface NewsPublicationResult { publishable: boolean; errors: string[]; }

export function validateNewsDraftForPublication(item: DailyNewsDraft): NewsPublicationResult {
  const errors: string[] = [];
  try {
    const source = new URL(item.sourceUrl);
    if (!['http:', 'https:'].includes(source.protocol)) errors.push("Source URL must use HTTP(S).");
  } catch { errors.push("A valid source URL is required."); }
  if (!item.headline.trim() || !item.subject.trim()) errors.push("Headline and subject are required.");
  if (!item.eventDate || !item.updatedAt) errors.push("Event and update dates are required.");
  if (!item.rightsNote.trim()) errors.push("Rights information is required.");
  if (Object.keys(item.englishByLevel).length === 0) errors.push("At least one level-specific English explanation is required.");
  if (!item.vietnameseExplanation.trim()) errors.push("Vietnamese explanation is required.");
  if (item.vocabulary.length === 0) errors.push("Vocabulary entries are required.");
  if (item.quiz.length < 2 || item.quiz.some((question) => !question.question.trim() || !question.answer.trim())) errors.push("A complete bilingual and subject quiz is required.");
  if (item.status !== "approved") errors.push("News must be human-approved before publication.");
  return { publishable: errors.length === 0, errors };
}

/**
 * Draft queue only. No item is published until a maintainer verifies the source,
 * dates, rights, paraphrase, and answer key. Empty content is intentional: the
 * system must never invent a current event or present an unverified article.
 */
export const dailyNewsDrafts: DailyNewsDraft[] = [
  {
    id: "news-source-verification-queue",
    headline: "Daily News source verification queue",
    subject: "Editorial workflow",
    eventDate: "",
    updatedAt: "2026-12-10",
    sourceName: "Approved publisher required",
    sourceUrl: "",
    rightsNote: "Do not publish until a permitted source URL, date, rights statement, and human reviewer are recorded.",
    status: "pending_review",
    englishByLevel: {},
    vietnameseExplanation: "Chưa có bản tin nào được kiểm duyệt để xuất bản.",
    vocabulary: [],
    grammar: [],
    quiz: [],
    whyItMatters: "A reliable news lesson needs a verified source and a clear publication decision.",
  },
];

export function getPublishedNews(): DailyNewsDraft[] {
  return dailyNewsDrafts.filter((item) => validateNewsDraftForPublication(item).publishable);
}
