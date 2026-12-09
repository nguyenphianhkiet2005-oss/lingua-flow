(function connectLinguaFlowBridge() {
  void chrome.runtime.sendMessage({ type: "LINGUAFLOW_READY" });
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type !== "YOUTUBE_VISIBLE_CAPTION" || !message.payload) return;
    window.postMessage({ source: "linguaflow-youtube-extension", type: "YOUTUBE_VISIBLE_CAPTION", payload: message.payload }, window.location.origin);
  });
})();
