let linguaFlowTabId = null;
const DEFAULT_ENABLED = true;

async function getEnabled() {
  const result = await chrome.storage.local.get({ enabled: DEFAULT_ENABLED });
  return result.enabled !== false;
}

function relay(message) {
  if (linguaFlowTabId === null) return;
  void chrome.tabs.sendMessage(linguaFlowTabId, message).catch(() => undefined);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "LINGUAFLOW_READY" && sender.tab?.id) {
    linguaFlowTabId = sender.tab.id;
    void getEnabled().then((enabled) => sendResponse({ ok: true, enabled }));
    return true;
  }
  if (message?.type === "SET_ENABLED") {
    const enabled = message.enabled !== false;
    void chrome.storage.local.set({ enabled }).then(() => {
      relay({ type: "LINGUAFLOW_EXTENSION_STATUS", payload: { enabled } });
      sendResponse({ ok: true, enabled });
    });
    return true;
  }
  if (message?.type === "GET_STATUS") {
    void chrome.storage.local.get({ enabled: DEFAULT_ENABLED, latestStatus: null, latestCaption: null }).then((result) => sendResponse({ enabled: result.enabled !== false, status: result.latestStatus, latestCaption: result.latestCaption }));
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
  if (message?.type === "OPEN_LINGUAFLOW") {
    void chrome.tabs.create({ url: "http://localhost:3000/learn" });
    sendResponse({ ok: true });
    return false;
  }
  return false;
});

chrome.tabs.onRemoved.addListener((tabId) => { if (tabId === linguaFlowTabId) linguaFlowTabId = null; });
