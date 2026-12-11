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
  return dailyNewsDrafts.filter((item) => item.status === "approved" && item.sourceUrl.length > 0 && item.eventDate.length > 0);
}
