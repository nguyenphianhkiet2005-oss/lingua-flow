import { prepareTranscriptionCues, type SpeechChunk } from "../media/transcription-cues";
import { detectSpeechRuntime, ENGLISH_SPEECH_PACK, LOCAL_SPEECH_PACK, type SpeechPackDefinition } from "./speech-packs";
import { getStoreRecord } from "../storage/indexedDb.ts";
import { writeLanguagePackState } from "./language-packs";
import type { SubtitleCue } from "../media/subtitles";

type TranscriptionProgress = (progress: { status: string; progress?: number; file?: string }) => void;
type Transcriber = (audio: Float32Array, options?: Record<string, unknown>) => Promise<{ text?: string; chunks?: SpeechChunk[] }>;

type SpeechRuntime = "wasm" | "webgpu";
let transcriberPromise: Promise<{ transcribe: Transcriber; runtime: SpeechRuntime; dispose: () => Promise<void> }> | null = null;

function languageCode(language: string): string | undefined {
  const codes: Record<string, string> = { English: "en", Vietnamese: "vi", French: "fr", Spanish: "es", German: "de", Japanese: "ja", Korean: "ko", "Chinese (Simplified)": "zh", "Chinese (Traditional)": "zh" };
  return codes[language];
}

async function createTranscriber(pack: SpeechPackDefinition, onProgress?: TranscriptionProgress) {
  const detected = detectSpeechRuntime();
  if (detected === "unsupported-device") throw new Error("This device does not expose WebAssembly or WebGPU for local transcription.");
  const { pipeline } = await import("@huggingface/transformers");
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu;
  const adapter = detected === "webgpu" ? await gpu?.requestAdapter().catch(() => null) : null;
  let runtime: SpeechRuntime = adapter ? "webgpu" : "wasm";
  const load = (device: SpeechRuntime) => pipeline("automatic-speech-recognition", pack.modelId, {
    dtype: "q8",
    device,
    progress_callback: (event) => {
      onProgress?.(event);
      if (event.status === "progress_total" && typeof event.progress === "number") {
        void writeLanguagePackState({ id: pack.packId, packId: pack.packId, status: "downloading", progress: event.progress, runtime: device, modelRevision: pack.revision, updatedAt: new Date().toISOString() });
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
  return { transcribe, runtime, dispose: () => model.dispose() };
}

export async function decodeAudioBlob(blob: Blob): Promise<Float32Array> {
  if (typeof OfflineAudioContext === "undefined") throw new Error("Trình duyệt này chưa hỗ trợ giải mã âm thanh trên thiết bị.");
  // Whisper expects mono PCM at 16 kHz. Let Web Audio resample during decoding.
  const context = new OfflineAudioContext(1, 1, 16000);
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  if (decoded.numberOfChannels === 1) return decoded.getChannelData(0);
  const mono = new Float32Array(decoded.length);
  const weight = 1 / decoded.numberOfChannels;
  for (let channel = 0; channel < decoded.numberOfChannels; channel += 1) {
    const samples = decoded.getChannelData(channel);
    for (let index = 0; index < samples.length; index += 1) {
      mono[index] += samples[index] * weight;
    }
  }
  return mono;
}

export async function transcribeLocalAudio(input: { audio: Float32Array; sourceLanguage: string; englishModel?: boolean; onProgress?: TranscriptionProgress }): Promise<{ cues: SubtitleCue[]; dropped: number; text: string; runtime: "wasm" | "webgpu" }> {
  const detected = detectSpeechRuntime();
  if (detected === "unsupported-device") throw new Error("Local transcription is unavailable because this device has no WASM/WebGPU runtime.");
  const english = input.sourceLanguage === "English" && input.englishModel === true;
  const pack = english ? ENGLISH_SPEECH_PACK : LOCAL_SPEECH_PACK;
  await writeLanguagePackState({ id: pack.packId, packId: pack.packId, status: "initializing", progress: 100, runtime: detected, modelRevision: pack.revision, updatedAt: new Date().toISOString() });
  const initialize = () => createTranscriber(pack, input.onProgress).catch((error) => {
    if (!english) transcriberPromise = null;
    void writeLanguagePackState({ id: pack.packId, packId: pack.packId, status: "failed", progress: 0, runtime: detected, modelRevision: pack.revision, error: error instanceof Error ? error.message : "Model initialization failed.", updatedAt: new Date().toISOString() });
    throw error;
  });
  // The optional English session is released after inference rather than keeping
  // two speech models resident. Browser model files remain available in cache.
  const session = await (english ? initialize() : (transcriberPromise ??= initialize()));
  const { transcribe, runtime } = session;
  try {
    input.onProgress?.({ status: "inference", progress: 50 });
    const output = await transcribe(input.audio, { return_timestamps: true, chunk_length_s: 30, stride_length_s: 5, ...(!english && languageCode(input.sourceLanguage) ? { language: languageCode(input.sourceLanguage), task: "transcribe" } : {}) });
    const { cues, dropped } = prepareTranscriptionCues(output.chunks ?? [], input.audio.length / 16);
    await writeLanguagePackState({ id: pack.packId, packId: pack.packId, status: "ready", progress: 100, runtime, modelRevision: pack.revision, updatedAt: new Date().toISOString() });
    return { cues, dropped, text: output.text?.trim() ?? cues.map((cue) => cue.text).join(" "), runtime };
  } finally {
    if (english) await session.dispose();
  }
}

export async function readTranscriptionPackState() {
  return getStoreRecord<{ id: string; packId: string; status: string; progress: number; error?: string; runtime?: string; modelRevision: string; updatedAt: string }>("language_packs", LOCAL_SPEECH_PACK.packId);
}
