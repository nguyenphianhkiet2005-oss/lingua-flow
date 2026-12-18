import type { publisherLessons } from "./publisher-lessons.ts";
import { parseSubtitleText, type SubtitleCue } from "./subtitles.ts";

type PublisherLesson = (typeof publisherLessons)[number];
type CaptionFetch = (url: string, init: RequestInit & { next: { revalidate: number } }) => Promise<Response>;

const maximumCaptionBytes = 250_000;

// Both formats are explicitly linked by the publisher for this video.
// Never follow an upstream redirect or fetch a user-supplied URL.
export async function loadPublisherCaptions(lesson: PublisherLesson, fetcher: CaptionFetch = fetch): Promise<SubtitleCue[]> {
  const sources = [
    { url: lesson.captionsUrl, format: "vtt" },
    { url: lesson.captionsSrtUrl, format: "srt" },
  ] as const;
  for (const { url, format } of sources) {
    try {
      const response = await fetcher(url, {
        redirect: "error",
        signal: AbortSignal.timeout(4000),
        next: { revalidate: 86400 },
      });
      if (!response.ok) continue;
      const size = Number(response.headers.get("content-length"));
      if (size > maximumCaptionBytes) continue;
      const text = await response.text();
      if (text.length > maximumCaptionBytes) continue;
      const start = text.replace(/^\uFEFF/, "").trimStart();
      if (format === "vtt" && !/^WEBVTT(?:\s|$)/.test(start)) continue;
      if (format === "srt" && !/^(?:\d+\s*\r?\n)?\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->/.test(start)) continue;
      const { cues } = parseSubtitleText(start, format);
      if (cues.length) return cues;
    } catch {
      // Try the same publisher's alternate format, not a third-party provider.
    }
  }
  throw new Error("Publisher captions are unavailable");
}
