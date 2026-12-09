(function startYouTubeCaptionBridge() {
  let enabled = true;
  let currentVideoId = new URL(window.location.href).searchParams.get("v") || "";
  let observer;
  let boundVideo = null;
  let unbindVideo = () => undefined;
  let panel = null;
  let panelVisible = false;
  let subtitleMode = "bilingual";
  const captionState = globalThis.LinguaFlowCaptionState.createCaptionState();

  function send(type, payload) {
    void chrome.runtime.sendMessage({ type, ...payload }).catch(() => undefined);
  }

  function videoIdFromLocation() {
    return new URL(window.location.href).searchParams.get("v") || currentVideoId;
  }

  function destroyPanel() {
    panel?.destroy();
    panel = null;
  }

  function ensurePanel() {
    if (!enabled || !panelVisible || panel || !globalThis.LinguaFlowLearningPanel) return;
    panel = globalThis.LinguaFlowLearningPanel.createLearningPanel({
      onSeek: (index) => {
        const cue = captionState.getSnapshot().captions[index];
        const video = document.querySelector("video");
        if (cue && video) video.currentTime = cue.startTime;
        if (cue) panel?.update({ selectedIndex: index });
        send("YOUTUBE_PLAYBACK_STATE", { payload: { videoId: videoIdFromLocation(), event: "panel-seek", currentTime: cue?.startTime ?? null, playbackState: video?.paused ? "paused" : "playing" } });
      },
      onTranslate: (cue) => send("LINGUAFLOW_TRANSLATE_REQUEST", { requestId: cue.id, videoId: videoIdFromLocation(), text: cue.text, sourceLanguage: "English", targetLanguage: "Vietnamese" }),
      onSave: (cue) => send("LINGUAFLOW_SAVE_SENTENCE", { sentence: cue.text, videoId: videoIdFromLocation(), startTime: cue.startTime }),
      onClose: () => { panelVisible = false; panel?.hide(); },
    });
    panel.update({ mode: subtitleMode });
  }

  function activatePanel() {
    if (!enabled) return { ok: false, error: "LinguaFlow is disabled." };
    panelVisible = true;
    ensurePanel();
    panel?.show();
    inspectVisibleCaption();
    return { ok: Boolean(panel) };
  }

  function inspectVisibleCaption() {
    if (!enabled) return;
    ensurePanel();
    const video = document.querySelector("video");
    const text = globalThis.LinguaFlowCaptionParser?.readVisibleCaptionText(document) ?? "";
    const currentTime = video?.currentTime ?? null;
    const playbackState = video?.paused ? "paused" : "playing";
    const videoId = videoIdFromLocation();
    if (text && typeof currentTime === "number") {
      const result = captionState.addCaption({ videoId, text, currentTime });
      if (result.added) send("YOUTUBE_VISIBLE_CAPTION", { videoId, text, currentTime, playbackState, observedAt: new Date().toISOString() });
    }
    captionState.setPlayback({ videoId, currentTime, duration: video?.duration, playbackState });
    const snapshot = captionState.getSnapshot();
    panel?.update({ captions: snapshot.captions, activeIndex: snapshot.activeIndex });
    if (snapshot.activeIndex >= 0 && panel) {
      panel.update({ selectedIndex: snapshot.activeIndex });
      panel.requestTranslation();
    }
    const statusKey = `${videoId}:${Boolean(text)}:${playbackState}`;
    if (statusKey !== inspectVisibleCaption.lastStatusKey) {
      inspectVisibleCaption.lastStatusKey = statusKey;
      send("YOUTUBE_CAPTION_STATUS", { payload: { videoId, available: Boolean(text), playbackState, currentTime } });
    }
  }

  function sendPlaybackState(eventName) {
    if (!enabled) return;
    const video = document.querySelector("video");
    send("YOUTUBE_PLAYBACK_STATE", { payload: { videoId: videoIdFromLocation(), event: eventName, currentTime: video?.currentTime ?? null, duration: video?.duration ?? null, playbackState: video?.paused ? "paused" : "playing", observedAt: new Date().toISOString() } });
    inspectVisibleCaption();
  }

  function bindVideo() {
    const video = document.querySelector("video");
    if (!video || video === boundVideo) return;
    unbindVideo();
    boundVideo = video;
    const listeners = ["play", "pause", "seeking", "loadedmetadata", "ended"].map((eventName) => {
      const listener = () => sendPlaybackState(eventName);
      video.addEventListener(eventName, listener);
      return [eventName, listener];
    });
    unbindVideo = () => listeners.forEach(([eventName, listener]) => video.removeEventListener(eventName, listener));
    sendPlaybackState("video-bound");
  }

  function setEnabled(nextEnabled) {
    enabled = nextEnabled !== false;
    if (!enabled) {
      panelVisible = false;
      destroyPanel();
      observer?.disconnect();
      unbindVideo();
      boundVideo = null;
      send("YOUTUBE_CAPTION_STATUS", { payload: { videoId: videoIdFromLocation(), available: false, playbackState: "disabled", currentTime: null } });
      return;
    }
    observe();
    ensurePanel();
    inspectVisibleCaption();
  }

  function observe() {
    observer?.disconnect();
    observer = new MutationObserver(inspectVisibleCaption);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    bindVideo();
    inspectVisibleCaption();
  }

  chrome.storage.local.get({ enabled: true, subtitleMode: "bilingual" }).then((result) => {
    enabled = result.enabled !== false;
    subtitleMode = result.subtitleMode || "bilingual";
    if (document.body) observe(); else document.addEventListener("DOMContentLoaded", observe, { once: true });
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.enabled) setEnabled(changes.enabled.newValue !== false);
    if (changes.subtitleMode) { subtitleMode = changes.subtitleMode.newValue; panel?.update({ mode: subtitleMode }); }
  });
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "OPEN_PANEL") {
      const result = activatePanel();
      sendResponse(result);
      return;
    }
    if (message?.type === "LINGUAFLOW_WEBSITE_CONNECTION") {
      panel?.update({ connection: message.connected ? "connected" : "disconnected" });
      return;
    }
    if (message?.type === "LINGUAFLOW_TRANSLATION_RESULT" && message.requestId && panel) panel.setTranslation(message.requestId, message.translation, message.error);
  });
  window.setInterval(() => {
    if (!enabled) return;
    const nextVideoId = videoIdFromLocation();
    if (nextVideoId !== currentVideoId) {
      currentVideoId = nextVideoId;
      captionState.reset(nextVideoId);
      panel?.update({ captions: [], activeIndex: -1, selectedIndex: -1, translation: null, connection: "connected" });
      sendPlaybackState("video-changed");
    }
    bindVideo();
    inspectVisibleCaption();
  }, 500);
})();
