export type YouTubeSource = {
  videoId: string;
  embedUrl: string;
};

export type LocalVideoSource = {
  fileName: string;
  objectUrl: string;
  blob?: Blob;
};

const localMediaExtensions = new Set(["mp4", "webm", "ogg", "mov", "m4v", "mp3", "wav", "m4a", "aac"]);
export const MAX_LOCAL_VIDEO_BYTES = 512 * 1024 * 1024;
const youtubeHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"]);

export function parseYouTubePlaylistUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (!["https:", "http:"].includes(url.protocol) || !youtubeHosts.has(url.hostname) || url.pathname !== "/playlist") return null;
    const playlistId = url.searchParams.get("list") ?? "";
    return /^[A-Za-z0-9_-]{2,80}$/.test(playlistId) ? playlistId : null;
  } catch {
    return null;
  }
}

// A shared video link can also identify a playlist. Keep ordinary video import
// independent from the player: callers opt into the accompanying list.
export function parseYouTubeVideoPlaylistUrl(value: string): string | null {
  if (!parseYouTubeUrl(value)) return null;
  const list = new URL(value.trim()).searchParams.get("list") ?? "";
  return /^[A-Za-z0-9_-]{2,80}$/.test(list) ? list : null;
}

export type YouTubePlaylistEntry = { id: string; index: number };

export function readYouTubePlaylistSelection(ids: unknown, position: number, preferredVideoId?: string): { entries: YouTubePlaylistEntry[]; selectedIndex: number | null; total: number } {
  if (!Array.isArray(ids)) return { entries: [], selectedIndex: null, total: 0 };
  const entries = ids.flatMap((id, index) => typeof id === "string" && /^[a-zA-Z0-9_-]{11}$/.test(id) ? [{ id, index }] : []);
  const current = entries.find((entry) => entry.index === position);
  const preferred = preferredVideoId
    ? (current?.id === preferredVideoId ? current : entries.find(entry => entry.id === preferredVideoId))
    : undefined;
  const selectedIndex = preferred?.index ?? current?.index ?? entries[0]?.index ?? null;
  return { entries, selectedIndex, total: ids.length };
}

export function parseYouTubeUrl(value: string): YouTubeSource | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const hostname = url.hostname.toLowerCase();
    let videoId = "";
    const pathParts = url.pathname.split("/").filter(Boolean);
    if (hostname === "youtu.be") {
      if (pathParts.length === 1) videoId = pathParts[0];
    } else if (youtubeHosts.has(hostname)) {
      if (url.pathname === "/watch") videoId = url.searchParams.get("v") ?? "";
      if (pathParts.length === 2 && ["shorts", "embed", "live"].includes(pathParts[0])) videoId = pathParts[1];
    }
    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;
    return { videoId, embedUrl: "https://www.youtube.com/embed/" + videoId };
  } catch {
    return null;
  }
}

export function isLikelyBrowserVideo(file: File): boolean {
  if (file.type.startsWith("video/") || file.type.startsWith("audio/")) return true;
  const extension = file.name.toLocaleLowerCase().split(".").pop();
  return extension ? localMediaExtensions.has(extension) : false;
}

export function validateLocalVideoFile(file: File, maxBytes = MAX_LOCAL_VIDEO_BYTES): string | null {
  if (!isLikelyBrowserVideo(file)) {
    return "This file does not look like browser-compatible video/audio media. Try MP4, WebM, OGG, MOV, M4V, MP3, WAV, or M4A.";
  }
  if (file.size <= 0) return "This video file is empty.";
  if (file.size > maxBytes) return "This media file is too large for local browser processing. Choose a file smaller than 512 MB.";
  return null;
}
