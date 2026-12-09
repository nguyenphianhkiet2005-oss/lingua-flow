(function startYouTubeCaptionBridge() {
  let enabled = true;
  let lastCaptionKey = "";
  let lastStatusKey = "";
  let currentVideoId = new URL(window.location.href).searchParams.get("v");
  let observer;
  let boundVideo = null;
  let unbindVideo = () => undefined;

  function send(type, payload) {
    void chrome.runtime.sendMessage({ type, ...payload }).catch(() => undefined);
  }

  function videoIdFromLocation() {
    return new URL(window.location.href).searchParams.get("v") || currentVideoId;
  }

  function inspectVisibleCaption() {
    if (!enabled) return;
    const video = document.querySelector("video");
    const text = globalThis.LinguaFlowCaptionParser?.readVisibleCaptionText(document) ?? "";
    const currentTime = video?.currentTime ?? null;
    const playbackState = video?.paused ? "paused" : "playing";
    const key = `${videoIdFromLocation()}:${text}:${Math.round((currentTime ?? 0) * 10)}`;
    if (text && key !== lastCaptionKey) {
      lastCaptionKey = key;
      send("YOUTUBE_VISIBLE_CAPTION", { videoId: videoIdFromLocation(), text, currentTime, playbackState, observedAt: new Date().toISOString() });
    }
    const statusKey = `${videoIdFromLocation()}:${Boolean(text)}:${playbackState}`;
    if (statusKey !== lastStatusKey) {
      lastStatusKey = statusKey;
      send("YOUTUBE_CAPTION_STATUS", { payload: { videoId: videoIdFromLocation(), available: Boolean(text), playbackState, currentTime } });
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

  function observe() {
    if (observer) observer.disconnect();
    observer = new MutationObserver(inspectVisibleCaption);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    bindVideo();
    inspectVisibleCaption();
  }

  chrome.storage.local.get({ enabled: true }).then((result) => {
    enabled = result.enabled !== false;
    if (document.body) observe(); else document.addEventListener("DOMContentLoaded", observe, { once: true });
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.enabled) return;
    enabled = changes.enabled.newValue !== false;
    if (!enabled) send("YOUTUBE_CAPTION_STATUS", { payload: { videoId: videoIdFromLocation(), available: false, playbackState: "disabled", currentTime: null } });
    else { lastCaptionKey = ""; lastStatusKey = ""; inspectVisibleCaption(); }
  });

  window.setInterval(() => {
    const nextVideoId = videoIdFromLocation();
    if (nextVideoId !== currentVideoId) {
      currentVideoId = nextVideoId;
      lastCaptionKey = "";
      lastStatusKey = "";
      sendPlaybackState("video-changed");
    }
    bindVideo();
    inspectVisibleCaption();
  }, 500);
})();
