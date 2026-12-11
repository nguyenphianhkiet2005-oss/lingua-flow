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
  version?: number;
  reviewerId?: string;
  reviewedAt?: string;
  context?: string;
  rights?: {
    sourceUrl: string;
    license?: string;
    attributionRequired: boolean;
    attributionText?: string;
    adaptationAllowed: boolean;
    redistributionAllowed: boolean;
    verifiedBy?: string;
  };
  status: NewsReviewStatus;
  englishByLevel: Partial<Record<CEFRLevel, string>>;
  vietnameseExplanation: string;
  vocabulary: Array<{ term: string; meaning: string }>;
  grammar: string[];
  quiz: Array<{ question: string; answer: string; domain: "language" | "subject" }>;
  whyItMatters: string;
}

export interface NewsPublicationResult { publishable: boolean; errors: string[]; }

export interface NewsSourceCandidate {
  sourceName: string;
  sourceUrl: string;
  eventDate: string;
  accessedAt: string;
  rights: NonNullable<DailyNewsDraft["rights"]>;
}

function validDate(value: string) { return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)); }

export function validateNewsDraftForPublication(item: DailyNewsDraft): NewsPublicationResult {
  const errors: string[] = [];
  try {
    const source = new URL(item.sourceUrl);
    if (!['http:', 'https:'].includes(source.protocol)) errors.push("Source URL must use HTTP(S).");
  } catch { errors.push("A valid source URL is required."); }
  if (!item.headline.trim() || !item.subject.trim()) errors.push("Headline and subject are required.");
  if (!validDate(item.eventDate) || !validDate(item.updatedAt)) errors.push("Event and update dates must be valid ISO calendar dates.");
  if (validDate(item.eventDate) && validDate(item.updatedAt) && item.eventDate > item.updatedAt) errors.push("Event date cannot be after the update date.");
  if (!item.rightsNote.trim()) errors.push("Rights information is required.");
  if (Object.keys(item.englishByLevel).length === 0 || Object.values(item.englishByLevel).some((text) => !text?.trim())) errors.push("Every supplied level must contain English content.");
  if (!item.vietnameseExplanation.trim()) errors.push("Vietnamese explanation is required.");
  if (item.vocabulary.length === 0 || item.vocabulary.some((entry) => !entry.term.trim() || !entry.meaning.trim())) errors.push("Vocabulary entries must include terms and meanings.");
  if (!item.context?.trim() || !item.whyItMatters.trim() || item.grammar.length === 0 || item.grammar.some((item) => !item.trim())) errors.push("Context, grammar and Why Does It Matter are required.");
  const domains = new Set(item.quiz.map((question) => question.domain));
  if (!domains.has("language") || !domains.has("subject")) errors.push("A Daily News lesson requires both language and subject quiz questions.");
  if (item.quiz.length < 2 || item.quiz.some((question) => !question.question.trim() || !question.answer.trim())) errors.push("A complete bilingual and subject quiz is required.");
  if (item.status !== "approved") errors.push("News must be human-approved before publication.");
  if (item.status === "approved" && (!item.reviewerId?.trim() || !item.reviewedAt || !validDate(item.reviewedAt.slice(0, 10)))) errors.push("Approved news requires a reviewer and review date.");
  if (item.status === "approved" && (!item.version || item.version < 1)) errors.push("Approved news requires a content version.");
  if (item.status === "approved" && (!item.rights || item.rights.sourceUrl !== item.sourceUrl || !item.rights.redistributionAllowed || !item.rights.adaptationAllowed || (item.rights.attributionRequired && !item.rights.attributionText) || !item.rights.verifiedBy?.trim())) errors.push("Approved news requires structured, verified adaptation, redistribution, and attribution rights.");
  return { publishable: errors.length === 0, errors };
}

/** Source intake creates an unapproved editorial draft; it never publishes or fabricates article text. */
export function createNewsDraftFromSource(source: NewsSourceCandidate, content: Omit<DailyNewsDraft, "id" | "sourceName" | "sourceUrl" | "eventDate" | "updatedAt" | "status" | "rights" | "version">): DailyNewsDraft {
  return { ...content, id: `news-draft-${Date.now()}`, sourceName: source.sourceName, sourceUrl: source.sourceUrl, eventDate: source.eventDate, updatedAt: source.accessedAt.slice(0, 10), status: "pending_review", rights: source.rights, version: 1 };
}

export function discoverDailyNewsSources(candidates: NewsSourceCandidate[]): NewsSourceCandidate[] {
  return candidates.filter((candidate) => {
    try {
      return /^https?:$/.test(new URL(candidate.sourceUrl).protocol) && candidate.rights.sourceUrl === candidate.sourceUrl && candidate.rights.redistributionAllowed && validDate(candidate.eventDate);
    } catch {
      return false;
    }
  });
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
    context: "Editorial queue placeholder; no event content is published.",
    version: 1,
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
