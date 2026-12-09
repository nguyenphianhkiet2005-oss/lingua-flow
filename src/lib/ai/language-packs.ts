import { getStoreRecord, putStoreRecord } from "../storage/indexedDb.ts";

export type LanguagePackStatus = "not-installed" | "downloading" | "initializing" | "ready" | "failed" | "unsupported-device";
export type LanguagePackRuntime = "wasm" | "webgpu";

export type LanguagePackDefinition = {
  packId: string;
  sourceLanguage: string;
  targetLanguage: string;
  modelId: string;
  revision: string;
  license: string;
  licenseUrl: string;
  modelUrl: string;
  runtime: readonly LanguagePackRuntime[];
  requiredFiles: readonly { path: string; sizeMiB: number }[];
  requiredDownloadMiB: number;
  estimatedMemoryMiB: { minimum: number; maximum: number };
  capabilities: readonly ["translation"];
  status: LanguagePackStatus;
};

export const LANGUAGE_PACKS: readonly LanguagePackDefinition[] = [
  {
    packId: "en-vi-optima-mt",
    sourceLanguage: "English",
    targetLanguage: "Vietnamese",
    modelId: "OptimaMT/en-vi",
    revision: "derived-from-Xenova/opus-mt-en-vi@30bcd461c0d7",
    license: "CC-BY-4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    modelUrl: "https://huggingface.co/OptimaMT/en-vi",
    runtime: ["wasm", "webgpu"],
    requiredFiles: [
      { path: "onnx/encoder_model_quantized.onnx", sizeMiB: 47.1 },
      { path: "onnx/decoder_model_merged_quantized.onnx", sizeMiB: 54.4 },
      { path: "tokenizer.json", sizeMiB: 5.16 },
      { path: "vocab.json", sizeMiB: 1.3 },
      { path: "source.spm", sizeMiB: 0.809 },
      { path: "target.spm", sizeMiB: 0.756 },
      { path: "config.json", sizeMiB: 0.00139 },
      { path: "generation_config.json", sizeMiB: 0.000293 },
      { path: "quantize_config.json", sizeMiB: 0.00312 },
      { path: "special_tokens_map.json", sizeMiB: 0.000074 },
      { path: "tokenizer_config.json", sizeMiB: 0.000282 },
    ],
    requiredDownloadMiB: 109.530159,
    estimatedMemoryMiB: { minimum: 155, maximum: 257 },
    capabilities: ["translation"],
    status: "not-installed",
  },
];

export type InstalledLanguagePack = {
  id: string;
  packId: string;
  status: LanguagePackStatus;
  runtime?: LanguagePackRuntime;
  progress: number;
  error?: string;
  modelRevision: string;
  updatedAt: string;
};

export function getLanguagePack(packId: string): LanguagePackDefinition | undefined {
  return LANGUAGE_PACKS.find((pack) => pack.packId === packId);
}

export function detectLanguagePackRuntime(): LanguagePackRuntime | "unsupported-device" {
  if (typeof navigator !== "undefined" && "gpu" in navigator) return "webgpu";
  if (typeof WebAssembly !== "undefined") return "wasm";
  return "unsupported-device";
}

export async function readLanguagePackState(packId: string): Promise<InstalledLanguagePack | undefined> {
  return getStoreRecord<InstalledLanguagePack>("language_packs", packId);
}

export async function writeLanguagePackState(state: InstalledLanguagePack): Promise<void> {
  return putStoreRecord("language_packs", state);
}
