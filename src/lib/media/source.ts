export type YouTubeSource = {
  videoId: string;
  embedUrl: string;
};

export type LocalVideoSource = {
  fileName: string;
  objectUrl: string;
};

const localVideoExtensions = new Set(["mp4", "webm", "ogg", "mov", "m4v"]);

export function parseYouTubeUrl(value: string): YouTubeSource | null {
  try {
    const url = new URL(value.trim());
    let videoId = "";
    if (url.hostname === "youtu.be") videoId = url.pathname.slice(1);
    if (url.hostname === "www.youtube.com" || url.hostname === "youtube.com") {
      if (url.pathname === "/watch") videoId = url.searchParams.get("v") ?? "";
      if (url.pathname.startsWith("/shorts/")) videoId = url.pathname.split("/")[2] ?? "";
      if (url.pathname.startsWith("/embed/")) videoId = url.pathname.split("/")[2] ?? "";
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
