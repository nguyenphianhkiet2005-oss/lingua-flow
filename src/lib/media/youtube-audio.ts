import { createHmac, timingSafeEqual } from "node:crypto";
import { parseNativeTranscript } from "./native-transcript";

const provider = "https://api.supadata.ai/v1/transcript";
const jobIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function sign(value: string, key: string) {
  return createHmac("sha256", key).update("linguaflow-audio:" + value).digest();
}

function tokenForJob(jobId: string, key: string) {
  const value = `${jobId}.${Date.now() + 600_000}`;
  return `${value}.${sign(value, key).toString("hex")}`;
}

function readJobToken(token: string, key: string) {
  const [id, expires, checksum, ...rest] = token.split(".");
  if (rest.length || !jobIdPattern.test(id) || !/^\d{13}$/.test(expires ?? "") ||
      !/^[a-f0-9]{64}$/.test(checksum ?? "") || Number(expires) <= Date.now()) return undefined;
  return timingSafeEqual(Buffer.from(checksum, "hex"), sign(`${id}.${expires}`, key)) ? id : undefined;
}

export function audioError(code: string, status: number) {
  return Response.json({ code }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function prepareYouTubeAudio(videoId: string, key: string) {
  const endpoint = new URL(provider);
  endpoint.searchParams.set("url", `https://www.youtube.com/watch?v=${videoId}`);
  endpoint.searchParams.set("mode", "generate");
  endpoint.searchParams.set("text", "false");
  return requestTranscript(endpoint, key);
}

export async function pollYouTubeAudio(token: string, key: string) {
  const jobId = readJobToken(token, key);
  if (!jobId) return audioError("audio_expired", 400);
  return requestTranscript(new URL(`${provider}/${jobId}`), key, token);
}

async function requestTranscript(endpoint: URL, key: string, token?: string) {
  try {
    const response = await fetch(endpoint, {
      headers: { "x-api-key": key },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(token ? 8000 : 105000),
    });
    if ([402, 429].includes(response.status)) return audioError("busy", 429);
    if ([403, 404, 422].includes(response.status)) return audioError("audio_unavailable", 422);
    if (!response.ok) return audioError("source_unavailable", 502);
    const body = await response.text();
    if (body.length > 2_000_000) return audioError("audio_unavailable", 422);
    const result = JSON.parse(body);
    const headers = { "Cache-Control": "private, no-store" };
    if (!token && response.status === 202 && typeof result?.jobId === "string" && jobIdPattern.test(result.jobId)) {
      return Response.json({ job: tokenForJob(result.jobId, key) }, { status: 202, headers });
    }
    if (token && ["queued", "active"].includes(result?.status)) {
      return Response.json({ job: token }, { status: 202, headers });
    }
    const transcript = parseNativeTranscript(result?.result ?? result);
    if (!transcript.cues.length) return audioError("audio_unavailable", 422);
    return Response.json({ ...transcript, generatedFromAudio: true }, { headers });
  } catch {
    return audioError("source_unavailable", 502);
  }
}
