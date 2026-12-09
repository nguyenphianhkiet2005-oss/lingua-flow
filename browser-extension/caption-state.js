(function exposeCaptionState(global) {
  function createCaptionState(maxCaptions = 100) {
    let videoId = "";
    let captions = [];
    let playback = { currentTime: 0, duration: 0, playbackState: "unknown" };

    function reset(nextVideoId) {
      videoId = nextVideoId || "";
      captions = [];
      playback = { currentTime: 0, duration: 0, playbackState: "unknown" };
    }

    function addCaption(input) {
      const text = String(input?.text || "").replace(/\s+/g, " ").trim();
      const currentTime = Number(input?.currentTime);
      const nextVideoId = String(input?.videoId || videoId || "");
      if (!text || !Number.isFinite(currentTime)) return { added: false, captions };
      if (nextVideoId !== videoId) reset(nextVideoId);
      const duplicate = captions.some((caption) =>
        caption.text === text && Math.abs(caption.startTime - currentTime) < 0.8,
      );
      if (duplicate) return { added: false, captions };
      captions = [...captions, {
        id: `${nextVideoId}:${Math.round(currentTime * 10)}:${text}`,
        videoId: nextVideoId,
        text,
        startTime: currentTime,
        endTime: Number.isFinite(Number(input?.endTime)) ? Number(input.endTime) : currentTime + 3,
      }].sort((left, right) => left.startTime - right.startTime).slice(-maxCaptions);
      return { added: true, captions };
    }

    function setPlayback(input) {
      const nextVideoId = String(input?.videoId || videoId || "");
      if (nextVideoId !== videoId) reset(nextVideoId);
      playback = {
        currentTime: Number.isFinite(Number(input?.currentTime)) ? Number(input.currentTime) : 0,
        duration: Number.isFinite(Number(input?.duration)) ? Number(input.duration) : 0,
        playbackState: String(input?.playbackState || "unknown"),
      };
    }

    function getSnapshot() {
      const current = playback.currentTime;
      const activeIndex = captions.findIndex((caption) => current >= caption.startTime && current < caption.endTime);
      return { videoId, captions: captions.slice(), playback: { ...playback }, activeIndex };
    }

    return { reset, addCaption, setPlayback, getSnapshot };
  }

  global.LinguaFlowCaptionState = { createCaptionState };
  if (typeof module !== "undefined") module.exports = { createCaptionState };
})(typeof globalThis !== "undefined" ? globalThis : window);
