let linguaFlowTabId = null;
let youtubeTabId = null;
const DEFAULT_ENABLED = true;
const TRANSLATION_MODEL = "OptimaMT/en-vi";

async function ensureOffscreenDocument() {
  if (!chrome.offscreen) throw new Error("Offscreen documents are unavailable in this browser.");
  const contexts = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"], documentUrls: [chrome.runtime.getURL("offscreen.html")] });
  if (contexts.length === 0) await chrome.offscreen.createDocument({ url: "offscreen.html", reasons: ["WORKERS"], justification: "Run the user-approved local translation model without requiring the LinguaFlow website." });
}

async function getTranslationState() {
  return chrome.storage.local.get({ translationConsent: false, translationStatus: "not-installed", translationError: null });
}

async function setTranslationState(patch) {
  const next = { ...(await getTranslationState()), ...patch };
  await chrome.storage.local.set(next);
  return next;
}

async function installTranslationPack() {
  await setTranslationState({ translationConsent: true, translationStatus: "downloading", translationError: null });
  await ensureOffscreenDocument();
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "OFFSCREEN_INSTALL_TRANSLATION", model: TRANSLATION_MODEL }, (result) => {
      if (chrome.runtime.lastError || !result?.ok) {
        const error = result?.error || chrome.runtime.lastError?.message || "Local translation model could not be initialized.";
        void setTranslationState({ translationStatus: "failed", translationError: error });
        resolve({ ok: false, error });
        return;
      }
      void setTranslationState({ translationStatus: "ready", translationError: null });
      resolve(result);
    });
  });
}

async function translateInExtension(message) {
  const state = await getTranslationState();
  if (!state.translationConsent || state.translationStatus !== "ready") return { ok: false, error: "Install the local translation pack from the extension popup first." };
  await ensureOffscreenDocument();
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "OFFSCREEN_TRANSLATE", requestId: message.requestId, text: message.text, sourceLanguage: message.sourceLanguage, targetLanguage: message.targetLanguage }, (result) => {
      resolve(chrome.runtime.lastError ? { ok: false, error: chrome.runtime.lastError.message } : (result || { ok: false, error: "No translation result returned." }));
    });
  });
}

async function getEnabled() {
  const result = await chrome.storage.local.get({ enabled: DEFAULT_ENABLED });
  return result.enabled !== false;
}

function relay(message) {
  if (linguaFlowTabId === null) return;
  void chrome.tabs.sendMessage(linguaFlowTabId, message).catch(() => undefined);
}

function relayToYouTube(message) {
  if (youtubeTabId === null) return;
  void chrome.tabs.sendMessage(youtubeTabId, message).catch(() => undefined);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "LINGUAFLOW_READY" && sender.tab?.id) {
    linguaFlowTabId = sender.tab.id;
    relayToYouTube({ type: "LINGUAFLOW_WEBSITE_CONNECTION", connected: true });
    void getEnabled().then((enabled) => sendResponse({ ok: true, enabled }));
    return true;
  }
  if (sender.tab?.id && sender.tab.url?.startsWith("https://www.youtube.com/watch")) youtubeTabId = sender.tab.id;
  if (sender.tab?.id && sender.tab.url?.startsWith("http://localhost:3000/learn")) linguaFlowTabId = sender.tab.id;
  if (message?.type === "SET_ENABLED") {
    const enabled = message.enabled !== false;
    void chrome.storage.local.set({ enabled }).then(() => {
      relay({ type: "LINGUAFLOW_EXTENSION_STATUS", payload: { enabled } });
      sendResponse({ ok: true, enabled });
    });
    return true;
  }
  if (message?.type === "GET_STATUS") {
    void chrome.storage.local.get({ enabled: DEFAULT_ENABLED, subtitleMode: "bilingual", latestStatus: null, latestCaption: null, translationStatus: "not-installed", translationError: null }).then((result) => sendResponse({ enabled: result.enabled !== false, subtitleMode: result.subtitleMode, status: result.latestStatus, latestCaption: result.latestCaption, translationStatus: result.translationStatus, translationError: result.translationError }));
    return true;
  }
  if (message?.type === "SET_SUBTITLE_MODE") {
    const allowed = ["original", "translated", "bilingual", "off"];
    const subtitleMode = allowed.includes(message.subtitleMode) ? message.subtitleMode : "bilingual";
    void chrome.storage.local.set({ subtitleMode }).then(() => { relay({ type: message.type, subtitleMode }); sendResponse({ ok: true, subtitleMode }); });
    return true;
  }
  if (message?.type === "YOUTUBE_VISIBLE_CAPTION" && sender.tab?.id) {
    void getEnabled().then((enabled) => {
      if (!enabled || typeof message.text !== "string" || !message.text.trim()) return;
      const record = { source: "linguaflow-youtube-extension", videoId: message.videoId, text: message.text.trim(), currentTime: message.currentTime ?? null, playbackState: message.playbackState ?? "unknown", observedAt: message.observedAt, sourceTabId: sender.tab.id };
      void chrome.storage.local.set({ latestCaption: record });
      relay({ type: "YOUTUBE_VISIBLE_CAPTION", payload: record });
    });
    sendResponse({ ok: true });
    return true;
  }
  if (message?.type === "LINGUAFLOW_TRANSLATE_REQUEST" && sender.tab?.id) {
    void translateInExtension(message).then((result) => {
      relayToYouTube({ type: "LINGUAFLOW_TRANSLATION_RESULT", requestId: message.requestId, translation: result.translation, error: result.error });
      sendResponse(result);
    });
    return true;
  }
  if (message?.type === "INSTALL_TRANSLATION") {
    void installTranslationPack().then(sendResponse).catch((error) => sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }));
    return true;
  }
  if (message?.type === "OFFSCREEN_TRANSLATION_PROGRESS") {
    const event = message.event || {};
    if (event.status === "progress_total") void setTranslationState({ translationStatus: "downloading", translationProgress: Number(event.progress ?? 0) });
    return false;
  }
  if (message?.type === "LINGUAFLOW_SAVE_SENTENCE" && sender.tab?.id) {
    relay({ type: message.type, sentence: message.sentence, videoId: message.videoId, startTime: message.startTime, sourceTabId: sender.tab.id });
    sendResponse({ ok: true });
    return false;
  }
  if (message?.type === "LINGUAFLOW_TRANSLATION_RESULT" && sender.tab?.id) {
    relayToYouTube(message);
    sendResponse({ ok: true });
    return false;
  }
  if (message?.type === "YOUTUBE_PLAYBACK_STATE" && sender.tab?.id) {
    void getEnabled().then((enabled) => {
      if (enabled) relay({ type: message.type, payload: { ...message.payload, sourceTabId: sender.tab.id } });
    });
    sendResponse({ ok: true });
    return true;
  }
  if (message?.type === "YOUTUBE_CAPTION_STATUS" && sender.tab?.id) {
    void getEnabled().then((enabled) => {
      const status = { ...message.payload, enabled, sourceTabId: sender.tab.id, observedAt: new Date().toISOString() };
      void chrome.storage.local.set({ latestStatus: status });
      relay({ type: "LINGUAFLOW_EXTENSION_STATUS", payload: status });
    });
    sendResponse({ ok: true });
    return true;
  }
  if (message?.type === "GET_LATEST_CAPTION") {
    void chrome.storage.local.get("latestCaption").then((result) => sendResponse(result.latestCaption ?? null));
    return true;
  }
  if (message?.type === "OPEN_PANEL") {
    void chrome.tabs.query({ active: true, lastFocusedWindow: true }).then(async ([tab]) => {
      if (!tab?.id || !tab.url?.startsWith("https://www.youtube.com/watch")) {
        sendResponse({ ok: false, error: "Open a YouTube video tab before activating the panel." });
        return;
      }
      youtubeTabId = tab.id;
      try {
        const result = await chrome.tabs.sendMessage(tab.id, { type: "OPEN_PANEL" });
        sendResponse(result?.ok ? result : { ok: false, error: "The LinguaFlow content script is not ready. Reload the YouTube tab and try again." });
      } catch {
        sendResponse({ ok: false, error: "The LinguaFlow content script is unavailable. Reload the YouTube tab and try again." });
      }
    });
    return true;
  }
  if (message?.type === "OPEN_LINGUAFLOW") {
    void chrome.tabs.create({ url: "http://localhost:3000/learn" });
    sendResponse({ ok: true });
    return false;
  }
  return false;
});

chrome.tabs.onRemoved.addListener((tabId) => { if (tabId === linguaFlowTabId) linguaFlowTabId = null; });
chrome.tabs.onRemoved.addListener((tabId) => { if (tabId === youtubeTabId) youtubeTabId = null; });
