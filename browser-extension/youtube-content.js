(function startYouTubeCaptionBridge() {
  let enabled = true;
  let currentVideoId = new URL(window.location.href).searchParams.get("v") || "";
  let observer;
  let boundVideo = null;
  let unbindVideo = () => undefined;
  let panel = null;
  let panelVisible = false;
  let subtitleMode = "bilingual";
  let subtitleOverlay = null;
  let layoutCleanup = null;
  let activeTranslationRequestId = null;
  let queuedTranslationCue = null;
  let activeTranslationText = "";
  let translatedCaptionId = null;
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
    subtitleOverlay?.destroy();
    subtitleOverlay = null;
    layoutCleanup?.();
    layoutCleanup = null;
    activeTranslationRequestId = null;
    queuedTranslationCue = null;
    activeTranslationText = "";
    translatedCaptionId = null;
  }

  function prepareLayout() {
    const columns = document.querySelector("#columns") ?? document.querySelector("ytd-watch-flexy #columns");
    if (!columns) return { mount: document.body, cleanup: () => undefined };
    const primary = columns.querySelector("#primary");
    const secondary = columns.querySelector("#secondary");
    const previous = { display: columns.style.display, gap: columns.style.gap, alignItems: columns.style.alignItems, primaryFlex: primary?.style.flex, primaryMinWidth: primary?.style.minWidth, secondaryDisplay: secondary?.style.display };
    columns.style.display = "flex";
    columns.style.gap = "16px";
    columns.style.alignItems = "flex-start";
    if (primary) { primary.style.flex = "1 1 auto"; primary.style.minWidth = "0"; }
    if (secondary) secondary.style.display = "none";
    return { mount: columns, cleanup: () => { columns.style.display = previous.display; columns.style.gap = previous.gap; columns.style.alignItems = previous.alignItems; if (primary) { primary.style.flex = previous.primaryFlex; primary.style.minWidth = previous.primaryMinWidth; } if (secondary) secondary.style.display = previous.secondaryDisplay; } };
  }

  function syncSubtitleOverlay(snapshot) {
    const cue = snapshot.captions[snapshot.activeIndex];
    subtitleOverlay?.update({ original: cue?.text ?? "", translation: cue?.id === translatedCaptionId ? activeTranslationText : "", mode: subtitleMode, pending: Boolean(cue && activeTranslationRequestId === cue.id) });
  }

  function scheduleTranslation(cue) {
    if (!cue || subtitleMode === "original" || subtitleMode === "off") return;
    if (activeTranslationRequestId) { queuedTranslationCue = cue; return; }
    activeTranslationRequestId = cue.id;
    activeTranslationText = "";
    translatedCaptionId = null;
    panel?.update({ translation: null, translationState: "loading" });
    send("LINGUAFLOW_TRANSLATE_REQUEST", { requestId: cue.id, videoId: videoIdFromLocation(), text: cue.text, sourceLanguage: "English", targetLanguage: "Vietnamese" });
    syncSubtitleOverlay(captionState.getSnapshot());
  }

  function ensurePanel() {
    if (!enabled || !panelVisible || panel || !globalThis.LinguaFlowLearningPanel) return;
    const layout = prepareLayout();
    layoutCleanup = layout.cleanup;
    panel = globalThis.LinguaFlowLearningPanel.createLearningPanel({
      mount: layout.mount,
      onSeek: (index) => {
        const cue = captionState.getSnapshot().captions[index];
        const video = document.querySelector("video");
        if (cue && video) video.currentTime = cue.startTime;
        if (cue) panel?.update({ selectedIndex: index });
        send("YOUTUBE_PLAYBACK_STATE", { payload: { videoId: videoIdFromLocation(), event: "panel-seek", currentTime: cue?.startTime ?? null, playbackState: video?.paused ? "paused" : "playing" } });
      },
      onTranslate: scheduleTranslation,
      onSave: (cue) => send("LINGUAFLOW_SAVE_SENTENCE", { sentence: cue.text, videoId: videoIdFromLocation(), startTime: cue.startTime }),
      onClose: () => { panelVisible = false; destroyPanel(); },
      onSettings: (next) => { subtitleMode = next.mode; syncSubtitleOverlay(captionState.getSnapshot()); },
      onDestroy: () => { layoutCleanup?.(); layoutCleanup = null; },
    });
    panel.update({ mode: subtitleMode });
    subtitleOverlay = globalThis.LinguaFlowLearningPanel.createSubtitleOverlay({ mount: document.querySelector("#movie_player") ?? document.querySelector(".html5-video-player") });
  }

  function activatePanel() {
    if (!enabled) return { ok: false, error: "LinguaFlow is disabled." };
    panelVisible = true;
    ensurePanel();
    panel?.show();
    if (!subtitleOverlay) subtitleOverlay = globalThis.LinguaFlowLearningPanel.createSubtitleOverlay({ mount: document.querySelector("#movie_player") ?? document.querySelector(".html5-video-player") });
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
    const activeCue = snapshot.captions[snapshot.activeIndex];
    panel?.update({ captions: snapshot.captions, activeIndex: snapshot.activeIndex, selectedIndex: snapshot.activeIndex, translation: activeCue && activeCue.id === translatedCaptionId ? activeTranslationText : null, translationState: activeCue && activeCue.id === activeTranslationRequestId ? "loading" : activeCue && activeCue.id === translatedCaptionId ? "ready" : "idle" });
    if (snapshot.activeIndex >= 0 && panel) {
      scheduleTranslation(activeCue);
    }
    syncSubtitleOverlay(snapshot);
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
    if (message?.type === "LINGUAFLOW_TRANSLATION_RESULT" && message.requestId) {
      if (message.requestId !== activeTranslationRequestId) return;
      const snapshot = captionState.getSnapshot();
      const activeCue = snapshot.captions[snapshot.activeIndex];
      if (activeCue?.id === message.requestId) {
        activeTranslationText = message.translation || "";
        translatedCaptionId = message.error ? null : message.requestId;
        panel?.setTranslation(message.requestId, message.translation, message.error);
        subtitleOverlay?.update({ original: activeCue.text, translation: message.translation, mode: subtitleMode, pending: false });
      }
      activeTranslationRequestId = null;
      const nextCue = queuedTranslationCue;
      queuedTranslationCue = null;
      if (nextCue && nextCue.id !== activeCue?.id) scheduleTranslation(nextCue);
    }
  });
  window.setInterval(() => {
    if (!enabled) return;
    const nextVideoId = videoIdFromLocation();
    if (nextVideoId !== currentVideoId) {
      currentVideoId = nextVideoId;
      captionState.reset(nextVideoId);
      activeTranslationRequestId = null;
      queuedTranslationCue = null;
      activeTranslationText = "";
      translatedCaptionId = null;
      panel?.update({ captions: [], activeIndex: -1, selectedIndex: -1, translation: null, connection: "connected" });
      subtitleOverlay?.update({ original: "", translation: "", mode: subtitleMode });
      sendPlaybackState("video-changed");
    }
    bindVideo();
    inspectVisibleCaption();
  }, 500);
})();
