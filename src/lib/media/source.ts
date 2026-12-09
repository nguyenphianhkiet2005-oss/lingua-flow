export type YouTubeSource = {
  videoId: string;
  embedUrl: string;
};

export type LocalVideoSource = {
  fileName: string;
  objectUrl: string;
  blob?: Blob;
};

const localVideoExtensions = new Set(["mp4", "webm", "ogg", "mov", "m4v"]);
export const MAX_LOCAL_VIDEO_BYTES = 512 * 1024 * 1024;

export function parseYouTubeUrl(value: string): YouTubeSource | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const hostname = url.hostname.toLowerCase();
    const youtubeHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"]);
    let videoId = "";
    const pathParts = url.pathname.split("/").filter(Boolean);
    if (hostname === "youtu.be") {
      if (pathParts.length === 1) videoId = pathParts[0];
    } else if (youtubeHosts.has(hostname)) {
      if (url.pathname === "/watch") videoId = url.searchParams.get("v") ?? "";
      if (pathParts.length === 2 && ["shorts", "embed", "live"].includes(pathParts[0])) videoId = pathParts[1];
    }
    if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) return null;
    return { videoId, embedUrl: "https://www.youtube.com/embed/" + videoId };
  } catch {
    return null;
  }
}

export function isLikelyBrowserVideo(file: File): boolean {
  if (file.type.startsWith("video/")) return true;
  const extension = file.name.toLocaleLowerCase().split(".").pop();
  return extension ? localVideoExtensions.has(extension) : false;
}

export function validateLocalVideoFile(file: File, maxBytes = MAX_LOCAL_VIDEO_BYTES): string | null {
  if (!isLikelyBrowserVideo(file)) {
    return "This file does not look like a browser-compatible video. Try MP4, WebM, OGG, MOV, or M4V.";
  }
  if (file.size <= 0) return "This video file is empty.";
  if (file.size > maxBytes) return "This video is too large for local browser playback. Choose a file smaller than 512 MB.";
  return null;
}
