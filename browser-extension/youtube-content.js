(function startYouTubeCaptionBridge() {
  const videoId = new URL(window.location.href).searchParams.get("v");
  if (!videoId) return;
  let lastText = "";
  let observer;
  function inspectVisibleCaption() {
    const text = globalThis.LinguaFlowCaptionParser?.readVisibleCaptionText(document) ?? "";
    if (!text || text === lastText) return;
    lastText = text;
    void chrome.runtime.sendMessage({ type: "YOUTUBE_VISIBLE_CAPTION", videoId, text, currentTime: document.querySelector("video")?.currentTime ?? null, observedAt: new Date().toISOString() });
  }
  function observe() {
    if (observer) observer.disconnect();
    observer = new MutationObserver(inspectVisibleCaption);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    inspectVisibleCaption();
  }
  if (document.body) observe(); else document.addEventListener("DOMContentLoaded", observe, { once: true });
})();
