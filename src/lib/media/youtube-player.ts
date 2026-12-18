export type YouTubePlayer = {
  getPlaylist: () => string[] | undefined;
  getPlaylistIndex: () => number;
  playVideo: () => void;
  pauseVideo: () => void;
  getCurrentTime: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  destroy: () => void;
};

type YouTubeApi = {
  Player: new (iframe: HTMLIFrameElement, options: {
    events: {
      onReady: (event: { target: YouTubePlayer }) => void;
      onStateChange: (event: { target: YouTubePlayer; data: number }) => void;
      onError: () => void;
    };
  }) => YouTubePlayer;
};

export const YOUTUBE_PLAYING = 1;

const scriptUrl = "https://www.youtube.com/iframe_api";
let pendingApi: Promise<YouTubeApi> | undefined;

// Adapted from gajus/youtube-player's loadYouTubeIframeApi.js (BSD-3-Clause).
// See docs/licenses/youtube-player.txt for the copyright and license notice.
export function loadYouTubePlayerApi(): Promise<YouTubeApi> {
  const browser = window as Window & {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  };
  if (browser.YT?.Player) return Promise.resolve(browser.YT);
  pendingApi ??= new Promise<YouTubeApi>((resolve, reject) => {
    const previous = browser.onYouTubeIframeAPIReady;
    const script = document.createElement("script");
    function cleanup() {
      window.clearTimeout(timeout);
      if (browser.onYouTubeIframeAPIReady === ready) browser.onYouTubeIframeAPIReady = previous;
      script.onerror = null;
    }
    function fail() {
      cleanup();
      script.remove();
      reject(new Error("YouTube player controls are unavailable."));
    }
    function ready() {
      cleanup();
      if (browser.YT?.Player) resolve(browser.YT);
      else fail();
      previous?.();
    }
    const timeout = window.setTimeout(fail, 12000);
    browser.onYouTubeIframeAPIReady = ready;
    script.src = scriptUrl;
    script.async = true;
    script.onerror = fail;
    document.head.append(script);
  }).catch((error) => {
    pendingApi = undefined;
    throw error;
  });
  return pendingApi;
}
