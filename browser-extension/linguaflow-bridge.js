(function connectLinguaFlowBridge() {
  const connectionId = crypto.randomUUID();
  void chrome.runtime.sendMessage({ type: "LINGUAFLOW_READY", connectionId }, (response) => {
    window.postMessage({ source: "linguaflow-youtube-extension", type: "LINGUAFLOW_EXTENSION_READY", payload: { connectionId, enabled: response?.enabled !== false } }, window.location.origin);
  });
  chrome.runtime.onMessage.addListener((message) => {
    if (!["YOUTUBE_VISIBLE_CAPTION", "YOUTUBE_PLAYBACK_STATE", "LINGUAFLOW_EXTENSION_STATUS", "LINGUAFLOW_TRANSLATE_REQUEST", "LINGUAFLOW_SAVE_SENTENCE", "LINGUAFLOW_TRANSLATION_RESULT"].includes(message?.type)) return;
    if (message.type === "LINGUAFLOW_TRANSLATE_REQUEST" || message.type === "LINGUAFLOW_SAVE_SENTENCE") {
      window.postMessage({ source: "linguaflow-youtube-extension", type: message.type, payload: { ...message, connectionId } }, window.location.origin);
      return;
    }
    if (message.type === "LINGUAFLOW_TRANSLATION_RESULT") {
      window.postMessage({ source: "linguaflow-youtube-extension", type: message.type, payload: { ...message, connectionId } }, window.location.origin);
      return;
    }
    if (!message.payload) return;
    window.postMessage({ source: "linguaflow-youtube-extension", type: message.type, payload: { ...message.payload, connectionId } }, window.location.origin);
  });
  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== window.location.origin || event.data?.source !== "linguaflow-linguaflow-panel") return;
    const message = event.data;
    if (!["LINGUAFLOW_TRANSLATION_RESULT", "LINGUAFLOW_SAVE_SENTENCE"].includes(message.type)) return;
    void chrome.runtime.sendMessage({ ...message, connectionId });
  });
})();
