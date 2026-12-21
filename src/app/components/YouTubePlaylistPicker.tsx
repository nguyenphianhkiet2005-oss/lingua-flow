"use client";

import { useEffect, useRef, useState } from "react";
import { loadYouTubePlayerApi, type YouTubePlayer } from "@/lib/media/youtube-player";
import type { PlaylistSession } from "@/lib/media/playlist-session";
import { readYouTubePlaylistSelection, type YouTubePlaylistEntry } from "@/lib/media/source";

type PlaylistState = {
  attempt: number;
  status: "ready" | "error";
  entries: YouTubePlaylistEntry[];
  total: number;
  selectedIndex: number | null;
  manual: boolean;
};

export default function YouTubePlaylistPicker({ playlistId, preferredVideoId, preparing, onSelect, onPaste, onLocalAudio, onSelectionChange }: {
  playlistId: string;
  preferredVideoId?: string;
  preparing: boolean;
  onSelect: (videoId: string, session: PlaylistSession) => void;
  onPaste: (videoId: string, session: PlaylistSession) => void;
  onLocalAudio: (videoId: string, session: PlaylistSession) => void;
  onSelectionChange: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<PlaylistState>();
  const current = state?.attempt === attempt ? state : undefined;
  const selected = current?.entries.find((entry) => entry.index === current.selectedIndex);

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
    let failed = false;
    let player: YouTubePlayer | undefined;
    const fail = () => {
      if (closed || failed) return;
      failed = true;
      window.clearTimeout(timeout);
      setState((previous) => previous?.attempt === attempt
        ? { ...previous, status: "error" }
        : { attempt, status: "error", entries: [], total: 0, selectedIndex: null, manual: false });
    };
    const timeout = window.setTimeout(fail, 18000);
    const sync = ({ target }: { target: YouTubePlayer }) => {
      if (closed || failed) return;
      try {
        const { entries, selectedIndex, total } = readYouTubePlaylistSelection(target.getPlaylist(), target.getPlaylistIndex(), preferredVideoId);
        if (!entries.length) return;
        window.clearTimeout(timeout);
        setState((previous) => {
          const manual = previous?.attempt === attempt && previous.manual && entries.some((entry) =>
            entry.index === previous.selectedIndex && entry.id === previous.entries.find((old) => old.index === previous.selectedIndex)?.id);
          return { attempt, status: "ready", entries, total, selectedIndex: manual ? previous.selectedIndex : selectedIndex, manual };
        });
      } catch {
        fail();
      }
    };
    void loadYouTubePlayerApi().then((api) => {
      if (!closed && !failed) {
        player = new api.Player(frame, { events: { onReady: sync, onStateChange: sync, onError: fail } });
      }
    }).catch(fail);
    return () => {
      closed = true;
      window.clearTimeout(timeout);
      player?.destroy();
      frame.remove();
    };
  }, [playlistId, preferredVideoId, attempt]);

  return (
    <section className="content-card youtube-playlist-picker" aria-label="Chọn video từ YouTube">
      <h2>Chọn video trong danh sách phát</h2>
      <p>Chọn video để tạo một bài học riêng. Không cần phát video trước.</p>
      <div className="imported-video-frame" ref={containerRef} />
      {!current && <p role="status">Đang chờ YouTube tải danh sách video…</p>}
      {current?.status === "error" && (
        <>
          <p role="status">{selected ? "Trình phát không kết nối được. Bạn vẫn có thể tạo bài từ danh sách video đã đọc." : "Chưa đọc được danh sách phát. Bạn có thể thử lại hoặc mở YouTube, sao chép link một video rồi dán vào ô trên."}</p>
          <button className="secondary-button" type="button" disabled={preparing} onClick={() => { onSelectionChange(); setAttempt((value) => value + 1); }}>Thử tải lại danh sách</button>
        </>
      )}
      {current && selected && preferredVideoId && !current.entries.some(entry => entry.id === preferredVideoId) && (
        <p role="status">Không thấy video trong link ở danh sách đã đọc. Bạn có thể chọn video khác bên dưới hoặc bấm Bắt đầu học để học đúng video trong link.</p>
      )}
      {current && selected && (
        <>
          <div className="playlist-video-select">
            <label htmlFor="playlist-video">Video trong danh sách</label>
            <select id="playlist-video" value={selected.index} disabled={preparing} onChange={(event) => {
              const index = Number(event.target.value);
              setState((previous) => previous && previous.attempt === attempt ? { ...previous, selectedIndex: index, manual: true } : previous);
              onSelectionChange();
            }}>
              {current.entries.map((entry) => <option key={entry.index} value={entry.index}>Video {entry.index + 1}/{current.total} · {entry.id}</option>)}
            </select>
          </div>
          <p>{current.entries.length}/{current.total} video có mã hợp lệ. Chọn theo thứ tự hoặc mã video; danh sách không cung cấp tiêu đề.</p>
          <button type="button" className="primary-button" disabled={preparing} onClick={() => {
            setState((previous) => previous && previous.attempt === attempt ? { ...previous, manual: true } : previous);
            onSelect(selected.id, { playlistId, entries: current.entries, total: current.total, selectedIndex: selected.index });
          }}>
            Tạo bài từ video {selected.index + 1}/{current.total}
          </button>
          <button type="button" className="secondary-button" disabled={preparing} onClick={() => {
            setState(previous => previous && previous.attempt === attempt ? { ...previous, manual: true } : previous);
            onPaste(selected.id, { playlistId, entries: current.entries, total: current.total, selectedIndex: selected.index });
          }}>Dán bản chép lời cho video đã chọn</button>
          <button type="button" className="secondary-button" disabled={preparing} onClick={() => {
            setState(previous => previous && previous.attempt === attempt ? { ...previous, manual: true } : previous);
            onLocalAudio(selected.id, { playlistId, entries: current.entries, total: current.total, selectedIndex: selected.index });
          }}>Tạo phụ đề từ tệp của video đã chọn</button>
        </>
      )}
      <a className="text-button" href={`https://www.youtube.com/playlist?list=${playlistId}`} target="_blank" rel="noopener noreferrer">Mở danh sách trên YouTube (tab mới)</a>
    </section>
  );
}
