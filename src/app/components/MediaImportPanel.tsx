"use client";

import { useEffect, useRef, useState } from "react";
import { parseSubtitleFileName, parseSubtitleText, type SubtitleCue } from "@/lib/media/subtitles";
import { isLikelyBrowserVideo, parseYouTubeUrl, type LocalVideoSource, type YouTubeSource } from "@/lib/media/source";

type MediaImportPanelProps = {
  onCueSelect?: (cue: SubtitleCue) => void;
};

export default function MediaImportPanel({ onCueSelect }: MediaImportPanelProps) {
  const [localVideo, setLocalVideo] = useState<LocalVideoSource | null>(null);
  const [youtube, setYoutube] = useState<YouTubeSource | null>(null);
  const [youtubeInput, setYoutubeInput] = useState("");
  const [cues, setCues] = useState<SubtitleCue[]>([]);
  const [activeCue, setActiveCue] = useState<number | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => () => {
    if (localVideo) URL.revokeObjectURL(localVideo.objectUrl);
  }, [localVideo]);

  function loadVideo(file: File) {
    setError("");
    if (!isLikelyBrowserVideo(file)) {
      setError("This file does not look like a browser-compatible video. Try MP4, WebM, OGG, MOV, or M4V.");
      return;
    }
    if (localVideo) URL.revokeObjectURL(localVideo.objectUrl);
    setYoutube(null);
    setLocalVideo({ fileName: file.name, objectUrl: URL.createObjectURL(file) });
  }

  async function loadSubtitles(file: File) {
    setError("");
    const format = parseSubtitleFileName(file.name);
    if (!format) {
      setError("Choose an SRT or VTT subtitle file.");
      return;
    }
    const result = parseSubtitleText(await file.text(), format);
    setCues(result.cues);
    setWarnings(result.warnings);
    setActiveCue(result.cues.length ? 0 : null);
  }

  function loadYouTube() {
    const source = parseYouTubeUrl(youtubeInput);
    if (!source) {
      setError("Enter a valid YouTube watch, short, embed, or youtu.be URL.");
      return;
    }
    if (localVideo) {
      URL.revokeObjectURL(localVideo.objectUrl);
      setLocalVideo(null);
    }
    setError("");
    setYoutube(source);
  }

  function seekToCue(cue: SubtitleCue, index: number) {
    setActiveCue(index);
    onCueSelect?.(cue);
    if (videoRef.current) {
      videoRef.current.currentTime = cue.startMs / 1000;
      void videoRef.current.play().catch(() => undefined);
    }
  }

  function updateActiveCue() {
    const seconds = videoRef.current?.currentTime ?? 0;
    const index = cues.findIndex((cue) => seconds * 1000 >= cue.startMs && seconds * 1000 < cue.endMs);
    if (index >= 0) setActiveCue(index);
  }

  return (
    <section className="content-card" aria-labelledby="media-import-title">
      <div className="card-heading">
        <div>
          <span className="page-eyebrow">YOUR CONTENT</span>
          <h2 id="media-import-title">Import a video and subtitles</h2>
        </div>
        <span className="page-eyebrow">GUEST MODE</span>
      </div>
      <div className="form-grid">
        <label>Local video
          <input type="file" accept="video/*,.mp4,.webm,.ogg,.mov,.m4v" onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) loadVideo(file);
            event.currentTarget.value = "";
          }} />
        </label>
        <label>Subtitles
          <input type="file" accept=".srt,.vtt,text/vtt,application/x-subrip" onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void loadSubtitles(file);
            event.currentTarget.value = "";
          }} />
        </label>
      </div>
      <form className="form-grid" onSubmit={(event) => { event.preventDefault(); loadYouTube(); }}>
        <label>YouTube URL
          <input value={youtubeInput} onChange={(event) => setYoutubeInput(event.target.value)} placeholder="https://www.youtube.com/watch?v=..." inputMode="url" />
        </label>
        <button className="secondary-button" type="submit">Load supported embed</button>
      </form>
      {error && <p className="form-message" role="alert">{error}</p>}
      {localVideo && <video ref={videoRef} className="imported-video" controls preload="metadata" src={localVideo.objectUrl} onTimeUpdate={updateActiveCue} onError={() => setError("This video could not be decoded by the browser. Try a playable MP4, WebM, OGG, MOV, or M4V file.")} aria-label={localVideo.fileName} />}
      {youtube && <div className="imported-video-frame"><iframe title="Imported YouTube video" src={youtube.embedUrl} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div>}
      {youtube && !cues.length && <p className="settings-help">The embed may be unavailable for private, restricted, or non-embeddable videos. Subtitle data must be imported separately.</p>}
      {warnings.length > 0 && <ul className="form-message" role="status">{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
      {cues.length > 0 && (
        <div className="transcript-panel" aria-label="Imported transcript">
          {cues.map((cue, index) => (
            <button type="button" className={activeCue === index ? "transcript-item active" : "transcript-item"} key={cue.id} onClick={() => seekToCue(cue, index)}>
              <span>{(cue.startMs / 1000).toFixed(1)}s</span>
              <div><strong>{cue.text}</strong><p>Original cue boundary preserved</p></div>
            </button>
          ))}
        </div>
      )}
      {!localVideo && !youtube && <p className="settings-help">Local files stay in this browser session. The temporary video URL is revoked when replaced or when this panel unmounts.</p>}
    </section>
  );
}
