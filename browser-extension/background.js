let linguaFlowTabId = null;
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "LINGUAFLOW_READY" && sender.tab?.id) {
    linguaFlowTabId = sender.tab.id;
    sendResponse({ ok: true });
    return;
  }
  if (message?.type === "YOUTUBE_VISIBLE_CAPTION" && sender.tab?.id) {
    const record = { source: "linguaflow-youtube-extension", videoId: message.videoId, text: message.text, observedAt: message.observedAt, sourceTabId: sender.tab.id };
    void chrome.storage.local.set({ latestCaption: record });
    if (linguaFlowTabId !== null) void chrome.tabs.sendMessage(linguaFlowTabId, { type: "YOUTUBE_VISIBLE_CAPTION", payload: record }).catch(() => undefined);
    sendResponse({ ok: true });
  }
  if (message?.type === "GET_LATEST_CAPTION") {
    chrome.storage.local.get("latestCaption").then((result) => sendResponse(result.latestCaption ?? null));
    return true;
  }
  if (message?.type === "OPEN_LINGUAFLOW") {
    void chrome.tabs.create({ url: "http://localhost:3000/learn" });
    sendResponse({ ok: true });
  }
  return undefined;
});
chrome.tabs.onRemoved.addListener((tabId) => { if (tabId === linguaFlowTabId) linguaFlowTabId = null; });
