import { findPublisherLesson } from "@/lib/media/publisher-lessons";
import { parseSubtitleText } from "@/lib/media/subtitles";

export async function GET(request: Request) {
  const videoId = new URL(request.url).searchParams.get("id") ?? "";
  const lesson = findPublisherLesson(videoId);
  if (!lesson) return Response.json({ error: "This video is not in the supported catalog." }, { status: 404 });

  try {
    const response = await fetch(lesson.captionsUrl, {
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 86400 },
    });
    if (!response.ok) throw new Error("Publisher captions are unavailable");
    const text = await response.text();
    if (!text.trimStart().startsWith("WEBVTT") || text.length > 250000) {
      throw new Error("Unexpected caption file");
    }
    const { cues } = parseSubtitleText(text, "vtt");
    if (cues.length === 0) throw new Error("No usable caption cues");
    return Response.json({ cues });
  } catch {
    return Response.json({ error: "Publisher captions are temporarily unavailable." }, { status: 502 });
  }
}
