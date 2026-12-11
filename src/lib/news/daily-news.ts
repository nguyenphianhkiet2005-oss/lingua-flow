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

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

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
      const accessedDate = candidate.accessedAt.slice(0, 10);
      return Boolean(candidate.sourceName.trim()) &&
        /^https?:$/.test(new URL(candidate.sourceUrl).protocol) &&
        candidate.rights.sourceUrl === candidate.sourceUrl &&
        candidate.rights.adaptationAllowed && candidate.rights.redistributionAllowed &&
        (!candidate.rights.attributionRequired || Boolean(candidate.rights.attributionText?.trim())) &&
        validDate(candidate.eventDate) && validDate(accessedDate) && candidate.eventDate <= accessedDate;
    } catch {
      return false;
    }
  });
}

const earthquakeSource = "https://earthquake.usgs.gov/product/dyfi/us7000ma74/us/1754616903692/us7000ma74_ciim_geo.pdf";

/** Draft content requires a maintainer decision before it enters the public feed. */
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
  {
    id: "new-jersey-earthquake-2024-04-05",
    headline: "How people reported the 2024 New Jersey earthquake",
    subject: "Science",
    eventDate: "2024-04-05",
    updatedAt: "2026-12-10",
    sourceName: "U.S. Geological Survey",
    sourceUrl: earthquakeSource,
    rightsNote: "Original lesson uses numeric event facts from the USGS map. No map image, article text, or third-party material is reproduced. USGS policy: https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits",
    rights: {
      sourceUrl: earthquakeSource,
      license: "U.S. public domain for USGS-produced data",
      attributionRequired: true,
      attributionText: "Earthquake data courtesy of the U.S. Geological Survey.",
      adaptationAllowed: true,
      redistributionAllowed: true,
    },
    version: 1,
    status: "pending_review",
    englishByLevel: {
      A2: "On April 5, 2024, an earthquake struck near New Jersey. The U.S. Geological Survey reported a magnitude of 4.8. People in several states reported how strongly the ground shook where they were.",
      B1: "On April 5, 2024, a magnitude 4.8 earthquake struck near New Jersey. The U.S. Geological Survey collected reports from people across the region. The reports helped show how shaking varied from place to place, even though the earthquake had a single reported magnitude.",
    },
    vietnameseExplanation: "Ngày 5 tháng 4 năm 2024, một trận động đất có độ lớn 4,8 xảy ra tại khu vực New Jersey. Người dân ở nhiều bang báo lại mức rung lắc tại nơi họ có mặt. Độ lớn mô tả quy mô của trận động đất, còn cường độ rung lắc có thể thay đổi theo địa điểm.",
    context: "This historical case uses one event to explain why earthquake reports distinguish magnitude from local shaking intensity.",
    vocabulary: [
      { term: "magnitude", meaning: "độ lớn của trận động đất" },
      { term: "shaking intensity", meaning: "cường độ rung lắc tại một địa điểm" },
      { term: "vary", meaning: "thay đổi tùy theo địa điểm hoặc điều kiện" },
    ],
    grammar: ["The irregular past tense struck uses the base verb strike. Example: An earthquake struck near New Jersey."],
    quiz: [
      { domain: "language", question: "What is the past tense of strike? / Dạng quá khứ của strike là gì?", answer: "struck" },
      { domain: "subject", question: "Can shaking intensity vary by location? / Cường độ rung lắc có thể khác nhau tùy địa điểm không?", answer: "Yes / Có" },
    ],
    whyItMatters: "Reading an earthquake report is easier when you can distinguish an event's magnitude from what people experienced locally.",
  },
];

export function getPublishedNews(items: DailyNewsDraft[] = dailyNewsDrafts): DailyNewsDraft[] {
  return items.filter((item) => validateNewsDraftForPublication(item).publishable)
    .sort((first, second) => second.eventDate.localeCompare(first.eventDate));
}
