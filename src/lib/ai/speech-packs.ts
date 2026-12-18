import { detectLanguagePackRuntime, type LanguagePackRuntime, type LanguagePackStatus } from "./language-packs";

export type SpeechPackDefinition = {
  packId: string;
  modelId: string;
  revision: string;
  license: string;
  licenseUrl: string;
  modelUrl: string;
  runtime: readonly LanguagePackRuntime[];
  requiredFiles: readonly { path: string; sizeMiB: number }[];
  requiredDownloadMiB: number;
  estimatedMemoryMiB: { minimum: number; maximum: number };
  languages: readonly string[];
  status: LanguagePackStatus;
};

export const LOCAL_SPEECH_PACK: SpeechPackDefinition = {
  packId: "whisper-tiny-multilingual",
  modelId: "Xenova/whisper-tiny",
  revision: "main",
  license: "Apache-2.0",
  licenseUrl: "https://www.apache.org/licenses/LICENSE-2.0",
  modelUrl: "https://huggingface.co/Xenova/whisper-tiny",
  runtime: ["wasm", "webgpu"],
  requiredFiles: [
    { path: "onnx/encoder_model_quantized.onnx", sizeMiB: 10.1 },
    { path: "onnx/decoder_model_merged_quantized.onnx", sizeMiB: 30.7 },
    { path: "tokenizer.json", sizeMiB: 2.48 },
    { path: "vocab.json", sizeMiB: 1.04 },
    { path: "merges.txt", sizeMiB: 0.494 },
    { path: "config.json", sizeMiB: 0.002 },
    { path: "generation_config.json", sizeMiB: 0.004 },
    { path: "preprocessor_config.json", sizeMiB: 0.001 },
    { path: "normalizer.json", sizeMiB: 0.053 },
  ],
  requiredDownloadMiB: 44.9,
  estimatedMemoryMiB: { minimum: 180, maximum: 420 },
  languages: ["English", "Vietnamese", "French", "Spanish", "German", "Japanese", "Chinese"],
  status: "not-installed",
};

// English-only sibling, selected explicitly for English audio. Same approximate
// download class as the multilingual tiny pack; no new language support claim.
export const ENGLISH_SPEECH_PACK: SpeechPackDefinition = {
  ...LOCAL_SPEECH_PACK,
  packId: "whisper-tiny-english",
  modelId: "Xenova/whisper-tiny.en",
  modelUrl: "https://huggingface.co/Xenova/whisper-tiny.en",
  languages: ["English"],
};

export function detectSpeechRuntime(): LanguagePackRuntime | "unsupported-device" {
  return detectLanguagePackRuntime();
}
