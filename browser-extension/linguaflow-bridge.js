(function connectLinguaFlowBridge() {
  const connectionId = crypto.randomUUID();
  void chrome.runtime.sendMessage({ type: "LINGUAFLOW_READY", connectionId }, (response) => {
    window.postMessage({ source: "linguaflow-youtube-extension", type: "LINGUAFLOW_EXTENSION_READY", payload: { connectionId, enabled: response?.enabled !== false } }, window.location.origin);
  });
  chrome.runtime.onMessage.addListener((message) => {
    if (!["YOUTUBE_VISIBLE_CAPTION", "YOUTUBE_PLAYBACK_STATE", "LINGUAFLOW_EXTENSION_STATUS"].includes(message?.type) || !message.payload) return;
    window.postMessage({ source: "linguaflow-youtube-extension", type: message.type, payload: { ...message.payload, connectionId } }, window.location.origin);
  });
})();
