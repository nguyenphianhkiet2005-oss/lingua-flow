import { deleteStoreRecord, getStoreRecord, putStoreRecord, readStoreRecords } from "../storage/indexedDb.ts";
import { detectLanguagePackRuntime, getLanguagePack, writeLanguagePackState, type LanguagePackRuntime } from "./language-packs";

type TranslationProgress = (progress: { status: string; file?: string; progress?: number; loaded?: number; total?: number }) => void;

type CachedTranslation = {
  id: string;
  kind: "translation";
  packId: string;
  modelRevision: string;
  sourceLanguage: string;
  targetLanguage: string;
  sentence: string;
  translation: string;
  createdAt: string;
};

type TranslationPipeline = (text: string) => Promise<Array<{ translation_text?: string }>>;

let pipelinePromise: Promise<TranslationPipeline> | null = null;
let activeRuntime: LanguagePackRuntime | null = null;

function cacheId(packId: string, revision: string, sourceLanguage: string, targetLanguage: string, sentence: string): string {
  return `translation:${packId}:${revision}:${sourceLanguage}:${targetLanguage}:${sentence}`;
}

async function createPipeline(onProgress?: TranslationProgress): Promise<TranslationPipeline> {
  const pack = getLanguagePack("en-vi-optima-mt");
  if (!pack) throw new Error("The English-Vietnamese translation pack is not registered.");
  const detected = detectLanguagePackRuntime();
  if (detected === "unsupported-device") throw new Error("This device does not expose WebAssembly or WebGPU for local translation.");
  activeRuntime = detected;
  const { pipeline } = await import("@huggingface/transformers");
  const options = {
    dtype: "q8" as const,
    ...(detected === "webgpu" ? { device: "webgpu" as const } : {}),
    progress_callback: onProgress,
  };
  const translator = await pipeline("translation", pack.modelId, options);
  return async (text: string) => {
    const output = await translator(text);
    return Array.isArray(output) ? output as Array<{ translation_text?: string }> : [];
  };
}

export function getActiveTranslationRuntime(): LanguagePackRuntime | null {
  return activeRuntime;
}

export async function translateLocalSentence(input: {
  sentence: string;
  sourceLanguage: string;
  targetLanguage: string;
  onProgress?: TranslationProgress;
}): Promise<{ translation: string; cached: boolean; runtime: LanguagePackRuntime }> {
  const pack = getLanguagePack("en-vi-optima-mt");
  if (!pack || input.sourceLanguage !== pack.sourceLanguage || input.targetLanguage !== pack.targetLanguage) {
    throw new Error("The installed local translation pack supports English to Vietnamese only.");
  }
  const id = cacheId(pack.packId, pack.revision, input.sourceLanguage, input.targetLanguage, input.sentence);
  const cached = await getStoreRecord<CachedTranslation>("ai_cache", id);
  if (cached?.translation) {
    const cachedRuntime = detectLanguagePackRuntime();
    if (cachedRuntime !== "unsupported-device") {
      activeRuntime = cachedRuntime;
      return { translation: cached.translation, cached: true, runtime: cachedRuntime };
    }
  }

  await writeLanguagePackState({ id: pack.packId, packId: pack.packId, status: "initializing", progress: 100, modelRevision: pack.revision, updatedAt: new Date().toISOString() });
  pipelinePromise ??= createPipeline(input.onProgress).catch((error) => {
    pipelinePromise = null;
    throw error;
  });
  const translator = await pipelinePromise;
  const [result] = await translator(input.sentence);
  const translation = result?.translation_text?.trim();
  if (!translation) throw new Error("The local translation model returned an empty result.");
  await putStoreRecord<CachedTranslation>("ai_cache", { id, kind: "translation", packId: pack.packId, modelRevision: pack.revision, sourceLanguage: input.sourceLanguage, targetLanguage: input.targetLanguage, sentence: input.sentence, translation, createdAt: new Date().toISOString() });
  await writeLanguagePackState({ id: pack.packId, packId: pack.packId, status: "ready", progress: 100, runtime: activeRuntime ?? undefined, modelRevision: pack.revision, updatedAt: new Date().toISOString() });
  return { translation, cached: false, runtime: activeRuntime ?? "wasm" };
}

export async function markTranslationPackDownloading(progress = 0): Promise<void> {
  const pack = getLanguagePack("en-vi-optima-mt");
  if (!pack) return;
  await writeLanguagePackState({ id: pack.packId, packId: pack.packId, status: "downloading", progress, modelRevision: pack.revision, updatedAt: new Date().toISOString() });
}

export async function removeLocalTranslationPack(): Promise<void> {
  const pack = getLanguagePack("en-vi-optima-mt");
  if (!pack) return;
  const cached = await readStoreRecords<CachedTranslation>("ai_cache");
  await Promise.all(cached.filter((item) => item.packId === pack.packId).map((item) => deleteStoreRecord("ai_cache", item.id)));
  if (typeof caches !== "undefined") await caches.delete("transformers-cache");
  pipelinePromise = null;
  activeRuntime = null;
  await deleteStoreRecord("language_packs", pack.packId);
}
