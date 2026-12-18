import { getStoreRecord, putStoreRecord } from "../storage/indexedDb.ts";
import { ALTERNATE_TRANSLATION_PACK_ID, getLanguagePack, writeLanguagePackState } from "./language-packs.ts";
import { correctKnownTranslation, modelSemanticWarning, preservesSubtitleFacts, TranslationFactMismatch } from "./local-translation.ts";

type AlternateCache = {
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
type Progress = (value: { status: string; progress?: number }) => void;

export function alternateTranslationCacheId(revision: string, sentence: string): string {
  return `translation:${ALTERNATE_TRANSLATION_PACK_ID}:${revision}:English:Vietnamese:${sentence}`;
}

export function checkAlternateTranslation(source: string, raw: string): string {
  const result = correctKnownTranslation(source, raw.trim());
  if (!result) throw new Error("Mô hình đối chiếu không trả về bản dịch.");
  if (!preservesSubtitleFacts(source, result)) {
    throw new TranslationFactMismatch("Bản dịch đối chiếu không giữ đúng giờ, số liệu hoặc đơn vị. Hãy giữ câu gốc hoặc tự chỉnh nghĩa.");
  }
  const warning = modelSemanticWarning(source, result);
  if (warning) throw new TranslationFactMismatch(warning);
  return result;
}

let queue = Promise.resolve();

// Deliberately separate from automatic playback and the smaller model. Release
// the larger ONNX session after each explicit comparison to limit retained memory.
export function translateAlternateSentence(sentence: string, onProgress?: Progress): Promise<{ translation: string; cached: boolean }> {
  const request = queue.then(() => translate(sentence, onProgress));
  queue = request.then(() => undefined, () => undefined);
  return request;
}

async function translate(sentence: string, onProgress?: Progress): Promise<{ translation: string; cached: boolean }> {
  const pack = getLanguagePack(ALTERNATE_TRANSLATION_PACK_ID);
  if (!pack || typeof WebAssembly === "undefined") throw new Error("Thiết bị không hỗ trợ gói dịch đối chiếu.");
  if (!sentence.trim() || sentence.length > 4000) throw new Error("Hãy chọn câu từ 1 đến 4000 ký tự.");
  const id = alternateTranslationCacheId(pack.revision, sentence);
  const cached = await getStoreRecord<AlternateCache>("ai_cache", id);
  if (cached?.translation && preservesSubtitleFacts(sentence, cached.translation) && !modelSemanticWarning(sentence, cached.translation)) return { translation: cached.translation, cached: true };
  const update = (status: "downloading" | "ready" | "failed", error?: string) =>
    writeLanguagePackState({ id: pack.packId, packId: pack.packId, status, progress: status === "ready" ? 100 : 0, modelRevision: pack.revision, runtime: "wasm", updatedAt: new Date().toISOString(), error });
  await update("downloading");
  try {
    const { pipeline } = await import("@huggingface/transformers");
    const model = await pipeline("translation", pack.modelId, { revision: pack.revision, dtype: "q8", device: "wasm", progress_callback: onProgress });
    let raw: string;
    try {
      const output = await model(sentence, { src_lang: "en", tgt_lang: "vi" });
      raw = Array.isArray(output) ? (output[0] as { translation_text?: string })?.translation_text ?? "" : "";
    } finally {
      await model.dispose();
    }
    await update("ready");
    const translation = checkAlternateTranslation(sentence, raw);
    await putStoreRecord<AlternateCache>("ai_cache", { id, kind: "translation", packId: pack.packId, modelRevision: pack.revision, sourceLanguage: "English", targetLanguage: "Vietnamese", sentence, translation, createdAt: new Date().toISOString() });
    return { translation, cached: false };
  } catch (error) {
    if (!(error instanceof TranslationFactMismatch)) await update("failed", "Không thể tải hoặc chạy mô hình đối chiếu trên thiết bị.");
    throw error;
  }
}
