"use client";

import { useEffect, useRef, useState } from "react";
import { loadYouTubePlayerApi, type YouTubePlayer } from "@/lib/media/youtube-player";

export default function YouTubePlaylistPicker({ playlistId, preparing, onSelect }: {
  playlistId: string;
  preparing: boolean;
  onSelect: (videoId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [video, setVideo] = useState<{ id: string; index: number; total: number }>();
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const url = new URL("https://www.youtube.com/embed");
    url.search = new URLSearchParams({
      listType: "playlist", list: playlistId, enablejsapi: "1", origin: window.location.origin,
    }).toString();
    const frame = document.createElement("iframe");
    frame.src = url.href;
    frame.title = "Danh sách phát YouTube";
    frame.allow = "autoplay; encrypted-media; picture-in-picture";
    frame.allowFullscreen = true;
    container.append(frame);
    let closed = false;
    let player: YouTubePlayer | undefined;
    const fail = () => { if (!closed) setUnavailable(true); };
    const timeout = window.setTimeout(fail, 18000);
    const sync = ({ target }: { target: YouTubePlayer }) => {
      if (closed) return;
      const ids = target.getPlaylist();
      const position = target.getPlaylistIndex();
      const index = position >= 0 ? position : 0;
      const id = ids?.[index];
      if (!ids || !id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) return;
      window.clearTimeout(timeout);
      setUnavailable(false);
      setVideo({ id, index, total: ids.length });
    };
    void loadYouTubePlayerApi().then((api) => {
      if (!closed) {
        player = new api.Player(frame, { events: { onReady: sync, onStateChange: sync, onError: fail } });
      }
    }).catch(fail);
    return () => {
      closed = true;
      window.clearTimeout(timeout);
      player?.destroy();
      frame.remove();
    };
  }, [playlistId]);

  return (
    <section className="content-card" aria-label="Chọn video từ YouTube">
      <h2>Chọn video trong danh sách phát</h2>
      <p>Chọn hoặc phát một video bằng nút danh sách trong trình phát, rồi bấm tạo bài.</p>
      <div className="imported-video-frame" ref={containerRef} />
      {video && <button type="button" className="primary-button" disabled={preparing} onClick={() => onSelect(video.id)}>
        Tạo bài từ video {video.index + 1}/{video.total}
      </button>}
      {!video && <p role="status">{unavailable ? "Chưa đọc được danh sách phát trong trình phát này." : "Đang chờ YouTube tải danh sách video…"}</p>}
      <a className="text-button" href={`https://www.youtube.com/playlist?list=${playlistId}`} target="_blank" rel="noreferrer">Mở danh sách trên YouTube</a>
    </section>
  );
}
