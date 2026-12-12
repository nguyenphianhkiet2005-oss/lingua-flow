import { createStableId } from "../domain/ids.ts";
import { detectSpeechRuntime, LOCAL_SPEECH_PACK } from "./speech-packs";
import { getStoreRecord } from "../storage/indexedDb.ts";
import { writeLanguagePackState } from "./language-packs";
import type { SubtitleCue } from "../media/subtitles";

type TranscriptionProgress = (progress: { status: string; progress?: number; file?: string }) => void;
type Transcriber = (audio: Float32Array, options?: Record<string, unknown>) => Promise<{ text?: string; chunks?: Array<{ timestamp?: [number | null, number | null]; text?: string }> }>;

type SpeechRuntime = "wasm" | "webgpu";
let transcriberPromise: Promise<{ transcribe: Transcriber; runtime: SpeechRuntime }> | null = null;

function languageCode(language: string): string | undefined {
  const codes: Record<string, string> = { English: "en", Vietnamese: "vi", French: "fr", Spanish: "es", German: "de", Japanese: "ja", Korean: "ko", "Chinese (Simplified)": "zh", "Chinese (Traditional)": "zh" };
  return codes[language];
}

async function createTranscriber(onProgress?: TranscriptionProgress) {
  const detected = detectSpeechRuntime();
  if (detected === "unsupported-device") throw new Error("This device does not expose WebAssembly or WebGPU for local transcription.");
  const { pipeline } = await import("@huggingface/transformers");
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu;
  const adapter = detected === "webgpu" ? await gpu?.requestAdapter().catch(() => null) : null;
  let runtime: SpeechRuntime = adapter ? "webgpu" : "wasm";
  const load = (device: SpeechRuntime) => pipeline("automatic-speech-recognition", LOCAL_SPEECH_PACK.modelId, {
    dtype: "q8",
    device,
    progress_callback: (event) => {
      onProgress?.(event);
      if (event.status === "progress_total" && typeof event.progress === "number") {
        void writeLanguagePackState({ id: LOCAL_SPEECH_PACK.packId, packId: LOCAL_SPEECH_PACK.packId, status: "downloading", progress: event.progress, runtime: device, modelRevision: LOCAL_SPEECH_PACK.revision, updatedAt: new Date().toISOString() });
      }
    },
  });
  let model;
  try {
    model = await load(runtime);
  } catch (error) {
    if (runtime !== "webgpu" || typeof WebAssembly === "undefined") throw error;
    runtime = "wasm";
    model = await load(runtime);
  }
  const transcribe: Transcriber = async (audio, options) => model(audio, options) as ReturnType<Transcriber>;
  return { transcribe, runtime };
}

export async function decodeAudioBlob(blob: Blob): Promise<Float32Array> {
  if (typeof window === "undefined" || !("AudioContext" in window)) throw new Error("This browser does not support local Web Audio decoding.");
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const length = Math.ceil(decoded.duration * 16000);
    const mono = new Float32Array(length);
    for (let channel = 0; channel < decoded.numberOfChannels; channel += 1) {
      const data = decoded.getChannelData(channel);
      for (let index = 0; index < length; index += 1) {
        const sourceIndex = Math.min(data.length - 1, Math.floor(index * decoded.sampleRate / 16000));
        mono[index] += (data[sourceIndex] ?? 0) / decoded.numberOfChannels;
      }
    }
    return mono;
  } finally {
    await context.close();
  }
}

export async function transcribeLocalAudio(input: { audio: Float32Array; sourceLanguage: string; onProgress?: TranscriptionProgress }): Promise<{ cues: SubtitleCue[]; text: string; runtime: "wasm" | "webgpu" }> {
  const detected = detectSpeechRuntime();
  if (detected === "unsupported-device") throw new Error("Local transcription is unavailable because this device has no WASM/WebGPU runtime.");
  await writeLanguagePackState({ id: LOCAL_SPEECH_PACK.packId, packId: LOCAL_SPEECH_PACK.packId, status: "initializing", progress: 100, runtime: detected, modelRevision: LOCAL_SPEECH_PACK.revision, updatedAt: new Date().toISOString() });
  transcriberPromise ??= createTranscriber(input.onProgress).catch((error) => { transcriberPromise = null; void writeLanguagePackState({ id: LOCAL_SPEECH_PACK.packId, packId: LOCAL_SPEECH_PACK.packId, status: "failed", progress: 0, runtime: detected, modelRevision: LOCAL_SPEECH_PACK.revision, error: error instanceof Error ? error.message : "Model initialization failed.", updatedAt: new Date().toISOString() }); throw error; });
  const { transcribe, runtime } = await transcriberPromise;
  input.onProgress?.({ status: "inference", progress: 50 });
  const output = await transcribe(input.audio, { return_timestamps: true, chunk_length_s: 30, stride_length_s: 5, ...(languageCode(input.sourceLanguage) ? { language: languageCode(input.sourceLanguage), task: "transcribe" } : {}) });
  const chunks = (output.chunks ?? []).filter((chunk) => chunk.text?.trim() && chunk.timestamp?.[0] !== null && chunk.timestamp?.[1] !== null);
  const cues = chunks.map((chunk, index) => ({ id: createStableId("cue"), cueIndex: index, startMs: Math.round((chunk.timestamp?.[0] ?? 0) * 1000), endMs: Math.max(Math.round((chunk.timestamp?.[1] ?? 0) * 1000), Math.round((chunk.timestamp?.[0] ?? 0) * 1000) + 250), text: chunk.text?.trim() ?? "", normalizedText: chunk.text?.replace(/\s+/g, " ").trim() ?? "" }));
  await writeLanguagePackState({ id: LOCAL_SPEECH_PACK.packId, packId: LOCAL_SPEECH_PACK.packId, status: "ready", progress: 100, runtime, modelRevision: LOCAL_SPEECH_PACK.revision, updatedAt: new Date().toISOString() });
  return { cues, text: output.text?.trim() ?? cues.map((cue) => cue.text).join(" "), runtime };
}

export async function readTranscriptionPackState() {
  return getStoreRecord<{ id: string; packId: string; status: string; progress: number; error?: string; runtime?: string; modelRevision: string; updatedAt: string }>("language_packs", LOCAL_SPEECH_PACK.packId);
}
