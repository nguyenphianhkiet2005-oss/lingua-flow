import { findPublisherLesson } from "@/lib/media/publisher-lessons";
import { parseSubtitleText } from "@/lib/media/subtitles";
import { parseNativeTranscript } from "@/lib/media/native-transcript";
import { checkAiTutorRateLimit } from "@/lib/ai/rate-limit";
import type { NextRequest } from "next/server";
import { audioError, pollYouTubeAudio, prepareYouTubeAudio } from "@/lib/media/youtube-audio";

export const maxDuration = 120;

export async function POST(request: NextRequest) {
  const key = process.env.SUPADATA_API_KEY?.trim();
  const approved = process.env.LINGUAFLOW_AI_AUDIO_VIDEO_IDS?.split(",").map((id) => id.trim()) ?? [];
  if (!key || approved.length === 0) return audioError("audio_disabled", 404);
  const { searchParams } = new URL(request.url);
  const job = searchParams.get("job");
  if (job) return pollYouTubeAudio(job, key);
  const id = searchParams.get("id") ?? "";
  if (!/^[a-zA-Z0-9_-]{11}$/.test(id) || !approved.includes(id)) return audioError("audio_disabled", 404);
  const rate = checkAiTutorRateLimit(request);
  if (!rate.allowed) return audioError("busy", 429);
  return prepareYouTubeAudio(id, key);
}

export function HEAD() {
  return new Response(null, {
    status: 204,
    headers: {
      "Cache-Control": "no-store",
      "X-LinguaFlow-Caption-Mode": process.env.SUPADATA_API_KEY?.trim() ? "youtube-native" : "catalog",
    },
  });
}

export async function GET(request: NextRequest) {
  const videoId = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return Response.json({ code: "invalid_video" }, { status: 400 });
  }
  const lesson = findPublisherLesson(videoId);
  if (!lesson) return loadNativeCaptions(request, videoId);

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
    return Response.json({ cues, language: "en" });
  } catch {
    return Response.json({ code: "source_unavailable" }, { status: 502 });
  }
}

async function loadNativeCaptions(request: NextRequest, videoId: string) {
  const key = process.env.SUPADATA_API_KEY?.trim();
  if (!key) return Response.json({ code: "catalog_only" }, { status: 404 });
  const rate = checkAiTutorRateLimit(request);
  if (!rate.allowed) {
    return Response.json({ code: "busy" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } });
  }
  const url = new URL("https://api.supadata.ai/v1/transcript");
  url.searchParams.set("url", `https://www.youtube.com/watch?v=${videoId}`);
  url.searchParams.set("mode", "native");
  url.searchParams.set("text", "false");

  try {
    const response = await fetch(url, {
      headers: { "x-api-key": key },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if ([204, 206, 403, 404].includes(response.status)) {
      return Response.json({ code: "no_captions" }, { status: 404 });
    }
    if ([402, 429].includes(response.status)) return Response.json({ code: "busy" }, { status: 429 });
    if (response.status !== 200) throw new Error("Transcript unavailable");
    const body = await response.text();
    if (body.length > 2_000_000) throw new Error("Transcript exceeds the import limit");
    const result = parseNativeTranscript(JSON.parse(body));
    if (result.cues.length === 0) return Response.json({ code: "no_captions" }, { status: 404 });
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ code: "source_unavailable" }, { status: 502 });
  }
}
