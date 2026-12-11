import { env, pipeline } from "./translation-runtime.js";

const MODEL = "OptimaMT/en-vi";
let translatorPromise = null;
let inferenceQueue = Promise.resolve();
const inFlight = new Map();

async function getTranslator(model = MODEL) {
  if (!translatorPromise) {
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    if (env.backends?.onnx?.wasm) {
      const localWasm = chrome.runtime.getURL("ort-wasm-simd-threaded.jsep.wasm");
      const localMjs = chrome.runtime.getURL("ort-wasm-simd-threaded.jsep.mjs");
      env.backends.onnx.wasm.wasmPaths = { wasm: localWasm, mjs: localMjs };
    }
    translatorPromise = pipeline("translation", model, { dtype: "q8", progress_callback: (event) => chrome.runtime.sendMessage({ type: "OFFSCREEN_TRANSLATION_PROGRESS", event }).catch(() => undefined) });
  }
  return translatorPromise;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "OFFSCREEN_INSTALL_TRANSLATION") {
    getTranslator(message.model).then(() => sendResponse({ ok: true, status: "ready" })).catch((error) => { translatorPromise = null; sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }); });
    return true;
  }
  if (message?.type !== "OFFSCREEN_TRANSLATE") return false;
  if (inFlight.has(message.requestId)) { inFlight.get(message.requestId).then(sendResponse); return true; }
  const task = inferenceQueue.then(async () => {
    const translator = await getTranslator();
    const output = await translator(message.text, { max_new_tokens: 128 });
    const translation = Array.isArray(output) ? output[0]?.translation : output?.translation;
    if (!translation) throw new Error("The local model returned no translation.");
    return { ok: true, translation };
  });
  inferenceQueue = task.then(() => undefined, () => undefined);
  const response = task.then((result) => result, (error) => ({ ok: false, error: error instanceof Error ? error.message : String(error) })).finally(() => inFlight.delete(message.requestId));
  inFlight.set(message.requestId, response);
  response.then(sendResponse);
  return true;
});
