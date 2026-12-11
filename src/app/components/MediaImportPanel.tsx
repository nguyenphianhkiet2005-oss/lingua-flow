"use client";

import { useEffect, useRef, useState } from "react";
import { parseSubtitleFileName, parseSubtitleText, serializeSubtitleCues, type SubtitleCue } from "@/lib/media/subtitles";
import { parseYouTubeUrl, type LocalVideoSource, type YouTubeSource, validateLocalVideoFile } from "@/lib/media/source";
import { registerLessonRuntime } from "../lib/lessons";
import { getLanguagePack, readLanguagePackState } from "@/lib/ai/language-packs";
import { translateLocalSentence } from "@/lib/ai/local-translation";
import { decodeAudioBlob, transcribeLocalAudio } from "@/lib/ai/local-transcription";
import { LOCAL_SPEECH_PACK } from "@/lib/ai/speech-packs";
import { createStableId } from "@/lib/domain/ids";
import { loadYouTubePlayerApi, YOUTUBE_PLAYING, type YouTubePlayer } from "@/lib/media/youtube-player";

type MediaImportPanelProps = {
  onCueSelect?: (cue: SubtitleCue) => void;
  onActiveCueChange?: (cue: SubtitleCue) => void;
  onPlaybackStart?: () => void;
  realLesson?: boolean;
  lessonId?: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  subtitleMode?: string;
  initialLocalVideo?: LocalVideoSource;
  initialYouTubeUrl?: string;
  initialCues?: SubtitleCue[];
  initialTranslatedCues?: Record<string, string>;
  knownVocabulary?: string[];
};

export default function MediaImportPanel({ onCueSelect, onActiveCueChange, onPlaybackStart, realLesson = false, lessonId, sourceLanguage = "English", targetLanguage = "Vietnamese", subtitleMode = "Original", initialLocalVideo, initialYouTubeUrl, initialCues, initialTranslatedCues, knownVocabulary = [] }: MediaImportPanelProps) {
  const [localVideo, setLocalVideo] = useState<LocalVideoSource | null>(() => initialLocalVideo ?? null);
  const [youtube, setYoutube] = useState<YouTubeSource | null>(() => initialYouTubeUrl ? parseYouTubeUrl(initialYouTubeUrl) : null);
  const [youtubeInput, setYoutubeInput] = useState("");
  const [cues, setCues] = useState<SubtitleCue[]>(() => initialCues ?? []);
  const [activeCue, setActiveCue] = useState<number | null>(() => initialCues?.length ? 0 : null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [videoStatus, setVideoStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const youtubeFrame = useRef<HTMLDivElement>(null);
  const youtubePlayer = useRef<YouTubePlayer | null>(null);
  const pendingYouTubeSeek = useRef<number | null>(null);
  const [youtubeControlsUnavailable, setYouTubeControlsUnavailable] = useState(false);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const playbackRecorded = useRef(false);
  const [followPlayback, setFollowPlayback] = useState(true);
  const [translatedCues, setTranslatedCues] = useState<Record<string, string>>(() => initialTranslatedCues ?? {});
  const [translatingCue, setTranslatingCue] = useState<string | null>(null);
  const [translationError, setTranslationError] = useState("");
  const [translationConsent, setTranslationConsent] = useState(false);
  const [transcriptionState, setTranscriptionState] = useState<"idle" | "decoding" | "downloading" | "transcribing" | "error">("idle");
  const [transcriptionProgress, setTranscriptionProgress] = useState(0);
  const [transcriptionError, setTranscriptionError] = useState("");
  const [extensionStatus, setExtensionStatus] = useState<"disconnected" | "connected" | "captions" | "unavailable" | "disabled">("disconnected");
  const extensionConnection = useRef<string | null>(null);
  const extensionTranslationRequest = useRef<string | null>(null);

  const updateActiveCueRef = useRef<(seconds?: number) => void>(() => undefined);
  const playbackStartedRef = useRef(onPlaybackStart);

  useEffect(() => {
    if (!followPlayback || activeCue === null) return;
    transcriptRef.current?.querySelector<HTMLElement>(`[data-cue-index="${activeCue}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeCue, followPlayback]);

  useEffect(() => {
    updateActiveCueRef.current = updateActiveCue;
    playbackStartedRef.current = onPlaybackStart;
  });

  useEffect(() => {
    const container = youtubeFrame.current;
    if (!youtube || !container) return;
    const url = new URL(youtube.embedUrl);
    url.searchParams.set("enablejsapi", "1");
    url.searchParams.set("origin", window.location.origin);
    const iframe = document.createElement("iframe");
    iframe.title = "Imported YouTube video";
    iframe.src = url.href;
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    iframe.allowFullscreen = true;
    container.append(iframe);

    let disposed = false;
    let player: YouTubePlayer | undefined;
    let playbackTimer: number | undefined;
    function stopTracking() {
      window.clearInterval(playbackTimer);
      playbackTimer = undefined;
    }
    const unavailable = () => {
      stopTracking();
      if (!disposed) setYouTubeControlsUnavailable(true);
    };
    const timer = window.setTimeout(unavailable, 18000);
    void loadYouTubePlayerApi().then((api) => {
      if (disposed) return;
      player = new api.Player(iframe, {
        events: {
          onReady: ({ target }) => {
            if (disposed) return;
            window.clearTimeout(timer);
            setYouTubeControlsUnavailable(false);
            youtubePlayer.current = target;
            if (pendingYouTubeSeek.current !== null) {
              target.seekTo(pendingYouTubeSeek.current, true);
              pendingYouTubeSeek.current = null;
            }
          },
          onStateChange: ({ target, data }) => {
            if (disposed) return;
            stopTracking();
            const syncTranscript = () => {
              const seconds = target.getCurrentTime();
              if (Number.isFinite(seconds)) updateActiveCueRef.current(seconds);
            };
            syncTranscript();
            if (data !== YOUTUBE_PLAYING) return;
            if (!playbackRecorded.current) {
              playbackRecorded.current = true;
              playbackStartedRef.current?.();
            }
            playbackTimer = window.setInterval(syncTranscript, 250);
          },
          onError: unavailable,
        },
      });
    }).catch(unavailable);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      stopTracking();
      youtubePlayer.current = null;
      pendingYouTubeSeek.current = null;
      player?.destroy();
      iframe.remove();
    };
  }, [youtube]);

  useEffect(() => {
    function receiveExtensionCue(event: MessageEvent) {
      if (event.source !== window || event.origin !== window.location.origin || event.data?.source !== "linguaflow-youtube-extension") return;
      if (event.data?.type === "LINGUAFLOW_EXTENSION_READY" && typeof event.data.payload?.connectionId === "string") {
        extensionConnection.current = event.data.payload.connectionId;
        setExtensionStatus(event.data.payload.enabled === false ? "disabled" : "connected");
        return;
      }
      if (event.data?.type === "LINGUAFLOW_TRANSLATE_REQUEST") {
        const request = event.data.payload;
        if (!realLesson || !youtube || request?.connectionId !== extensionConnection.current || request?.videoId !== youtube.videoId || typeof request.requestId !== "string" || typeof request.text !== "string") return;
        extensionTranslationRequest.current = request.requestId;
        void readLanguagePackState("en-vi-optima-mt").then((packState) => {
          if (packState?.status !== "ready") throw new Error("Install the local English → Vietnamese translation pack in the LinguaFlow workspace first.");
          return translateLocalSentence({ sentence: request.text, sourceLanguage: request.sourceLanguage ?? sourceLanguage, targetLanguage: request.targetLanguage ?? targetLanguage });
        }).then((result) => {
          if (extensionTranslationRequest.current !== request.requestId) return;
          window.postMessage({ source: "linguaflow-linguaflow-panel", type: "LINGUAFLOW_TRANSLATION_RESULT", requestId: request.requestId, translation: result.translation }, window.location.origin);
        }).catch((failure) => {
          if (extensionTranslationRequest.current !== request.requestId) return;
          window.postMessage({ source: "linguaflow-linguaflow-panel", type: "LINGUAFLOW_TRANSLATION_RESULT", requestId: request.requestId, error: failure instanceof Error ? failure.message : "Local translation failed." }, window.location.origin);
        });
        return;
      }
      const payload = event.data?.payload;
      if (!realLesson || !youtube || payload?.connectionId !== extensionConnection.current || payload?.videoId !== youtube.videoId) return;
      if (event.data?.type === "LINGUAFLOW_EXTENSION_STATUS") {
        setExtensionStatus(payload.enabled === false ? "disabled" : payload.available ? "captions" : "unavailable");
        return;
      }
      if (event.data?.type === "YOUTUBE_PLAYBACK_STATE") {
        if (typeof payload.currentTime === "number") updateActiveCueRef.current(payload.currentTime);
        return;
      }
      if (event.data?.type !== "YOUTUBE_VISIBLE_CAPTION" || typeof payload.text !== "string") return;
      const startMs = Math.max(0, Math.round(Number(payload.currentTime ?? 0) * 1000));
      const cue: SubtitleCue = { id: createStableId("extension-cue"), cueIndex: 0, startMs, endMs: startMs + 3000, text: payload.text.trim(), normalizedText: payload.text.replace(/\s+/g, " ").trim() };
      if (!cue.text) return;
      setCues((current) => {
        if (current.some((item) => item.text === cue.text && Math.abs(item.startMs - cue.startMs) < 800)) return current;
        const next = [...current, { ...cue, cueIndex: current.length }].sort((left, right) => left.startMs - right.startMs).map((item, index) => ({ ...item, cueIndex: index }));
        if (lessonId) registerLessonRuntime(lessonId, { localVideo: localVideo ?? undefined, cues: next, translatedCues });
        onCueSelect?.(cue);
        onActiveCueChange?.(cue);
        return next;
      });
    }
    window.addEventListener("message", receiveExtensionCue);
    return () => window.removeEventListener("message", receiveExtensionCue);
  }, [lessonId, localVideo, onActiveCueChange, onCueSelect, realLesson, sourceLanguage, targetLanguage, translatedCues, youtube]);

  useEffect(() => () => {
    if (localVideo) URL.revokeObjectURL(localVideo.objectUrl);
  }, [localVideo]);

  function loadVideo(file: File) {
    setError("");
    const validationError = validateLocalVideoFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    if (localVideo) URL.revokeObjectURL(localVideo.objectUrl);
    setYoutube(null);
    setVideoStatus("loading");
    setCurrentTime(0);
    setDuration(0);
    const nextVideo = { fileName: file.name, blob: file, objectUrl: URL.createObjectURL(file) };
    setLocalVideo(nextVideo);
    if (lessonId) registerLessonRuntime(lessonId, { localVideo: nextVideo, cues });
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
    if (lessonId) registerLessonRuntime(lessonId, { localVideo: localVideo ?? undefined, cues: result.cues });
  }

  async function translateCue(cue: SubtitleCue) {
    const pack = getLanguagePack("en-vi-optima-mt");
    if (!pack || sourceLanguage !== pack.sourceLanguage || targetLanguage !== pack.targetLanguage) {
      setTranslationError("Install the English → Vietnamese translation pack to translate this cue locally.");
      return;
    }
    if (!translationConsent) {
      const accepted = window.confirm(`Translate subtitle cues locally with the ${pack.modelId} pack? The first use may download about ${pack.requiredDownloadMiB.toFixed(2)} MiB.`);
      if (!accepted) return;
      setTranslationConsent(true);
    }
    setTranslatingCue(cue.id);
    setTranslationError("");
    try {
      const result = await translateLocalSentence({ sentence: cue.text, sourceLanguage, targetLanguage });
      const next = { ...translatedCues, [cue.id]: result.translation };
      setTranslatedCues(next);
      if (lessonId) registerLessonRuntime(lessonId, { localVideo: localVideo ?? undefined, cues, translatedCues: next });
    } catch (translationFailure) {
      setTranslationError(translationFailure instanceof Error ? translationFailure.message : "Unable to translate this subtitle cue locally.");
    } finally {
      setTranslatingCue(null);
    }
  }

  async function generateSubtitles() {
    if (!localVideo?.blob) {
      setTranscriptionError("Automatic subtitles are available for local video or audio files only. Import an SRT/VTT file for YouTube lessons.");
      return;
    }
    if (cues.length && !window.confirm("Replace the currently imported subtitles with locally generated subtitles? The original file is not modified.")) return;
    if (!window.confirm(`Install the local ${LOCAL_SPEECH_PACK.modelId} speech pack? It requires about ${LOCAL_SPEECH_PACK.requiredDownloadMiB.toFixed(1)} MiB and runs on this device.`)) return;
    setTranscriptionError("");
    setTranscriptionProgress(0);
    setTranscriptionState("decoding");
    try {
      const audio = await decodeAudioBlob(localVideo.blob);
      setTranscriptionState("downloading");
      const result = await transcribeLocalAudio({
        audio,
        sourceLanguage,
        onProgress: (progress) => {
          if (progress.status === "inference") setTranscriptionState("transcribing");
          if (typeof progress.progress === "number") setTranscriptionProgress(Math.round(progress.progress));
        },
      });
      if (!result.cues.length) throw new Error("The speech model did not detect timestamped speech in this media.");
      setCues(result.cues);
      setActiveCue(0);
      onCueSelect?.(result.cues[0]);
      onActiveCueChange?.(result.cues[0]);
      setWarnings([`Generated locally with ${LOCAL_SPEECH_PACK.modelId}. Review the transcript before saving or exporting it.`]);
      if (lessonId) registerLessonRuntime(lessonId, { localVideo, cues: result.cues, translatedCues });
    } catch (transcriptionFailure) {
      setTranscriptionError(transcriptionFailure instanceof Error ? transcriptionFailure.message : "Unable to generate local subtitles.");
      setTranscriptionState("error");
      return;
    }
    setTranscriptionState("idle");
    setTranscriptionProgress(100);
  }

  function downloadSubtitles(format: "srt" | "vtt") {
    const blob = new Blob([serializeSubtitleCues(cues, format)], { type: format === "srt" ? "application/x-subrip" : "text/vtt" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${localVideo?.fileName.replace(/\.[^.]+$/, "") ?? "linguaflow-subtitles"}.${format}`;
    link.click();
    URL.revokeObjectURL(url);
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
    } else if (youtube) {
      const seconds = cue.startMs / 1000;
      if (youtubePlayer.current) youtubePlayer.current.seekTo(seconds, true);
      else pendingYouTubeSeek.current = seconds;
    }
  }

  function updateActiveCue(seconds = videoRef.current?.currentTime ?? 0) {
    setCurrentTime(seconds);
    const index = cues.findIndex((cue) => seconds * 1000 >= cue.startMs && seconds * 1000 < cue.endMs);
    if (index >= 0) {
      setActiveCue(index);
      onActiveCueChange?.(cues[index]);
    }
  }

  function seekToTime(seconds: number) {
    if (!videoRef.current || !Number.isFinite(seconds)) return;
    videoRef.current.currentTime = Math.max(0, Math.min(seconds, duration || seconds));
    updateActiveCue(videoRef.current.currentTime);
  }

  function selectCueAtOffset(offset: number) {
    if (!cues.length) return;
    const currentIndex = activeCue ?? 0;
    const nextIndex = Math.max(0, Math.min(currentIndex + offset, cues.length - 1));
    seekToCue(cues[nextIndex], nextIndex);
  }

  function replaySelectedCue() {
    if (activeCue !== null && cues[activeCue]) {
      seekToCue(cues[activeCue], activeCue);
      return;
    }
    seekToTime(0);
    void videoRef.current?.play().catch(() => undefined);
  }

  const currentCue = activeCue === null ? undefined : cues[activeCue];
  const translationOnly = subtitleMode === "Translated" || subtitleMode === "Translation only";
  const showTranslation = translationOnly || subtitleMode === "Bilingual" || subtitleMode === "Both";

  return (
    <section className="content-card media-import-card" aria-labelledby="media-import-title">
      <div className="card-heading">
        <div>
          <span className="page-eyebrow">YOUR CONTENT</span>
          <h2 id="media-import-title">{realLesson ? "Your lesson media" : "Import a video and subtitles"}</h2>
        </div>
        <span className="page-eyebrow">GUEST MODE</span>
      </div>
      <div className="form-grid">
        <label>{realLesson ? "Replace video" : "Local video"}
          <input type="file" accept="video/*,audio/*,.mp4,.webm,.ogg,.mov,.m4v,.mp3,.wav,.m4a,.aac" onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) loadVideo(file);
            event.currentTarget.value = "";
          }} />
        </label>
        <label>{realLesson ? "Import subtitles" : "Subtitles"}
          <input type="file" accept=".srt,.vtt,text/vtt,application/x-subrip" onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void loadSubtitles(file);
            event.currentTarget.value = "";
          }} />
        </label>
      </div>
      {localVideo && <div className="media-subtitle-actions"><button type="button" className="secondary-button" onClick={() => void generateSubtitles()} disabled={transcriptionState !== "idle" && transcriptionState !== "error"}>{transcriptionState === "idle" || transcriptionState === "error" ? "Generate subtitles locally" : `${transcriptionState === "decoding" ? "Decoding audio" : transcriptionState === "downloading" ? "Loading speech model" : "Transcribing"} · ${transcriptionProgress}%`}</button>{cues.length > 0 && <><button type="button" className="text-button" onClick={() => downloadSubtitles("srt")}>Export SRT</button><button type="button" className="text-button" onClick={() => downloadSubtitles("vtt")}>Export VTT</button></>}</div>}
      {!realLesson && <form className="form-grid" onSubmit={(event) => { event.preventDefault(); loadYouTube(); }}>
        <label>YouTube URL
          <input value={youtubeInput} onChange={(event) => setYoutubeInput(event.target.value)} placeholder="https://www.youtube.com/watch?v=..." inputMode="url" />
        </label>
        <button className="secondary-button" type="submit">Load supported embed</button>
      </form>}
      {error && <p className="form-message" role="alert">{error}</p>}
      {localVideo && (
        <>
          <video
            ref={videoRef}
            className="imported-video"
            controls
            preload="metadata"
            src={localVideo.objectUrl}
            onPlay={() => {
              if (!playbackRecorded.current) {
                playbackRecorded.current = true;
                onPlaybackStart?.();
              }
            }}
            onLoadStart={() => setVideoStatus("loading")}
            onLoadedMetadata={(event) => {
              setDuration(event.currentTarget.duration);
              setVideoStatus("ready");
            }}
            onTimeUpdate={(event) => updateActiveCue(event.currentTarget.currentTime)}
            onError={() => {
              setVideoStatus("error");
              setError("This media could not be decoded by the browser. Try a playable MP4, WebM, OGG, MOV, M4V, MP3, WAV, or M4A file.");
            }}
            aria-label={localVideo.fileName}
          />
          <div className="media-player-status" role="status">
            {videoStatus === "loading" && "Loading video metadata…"}
            {videoStatus === "ready" && currentTime.toFixed(0) + "s / " + duration.toFixed(0) + "s"}
            {videoStatus === "error" && "Video playback unavailable"}
          </div>
          <div className="media-player-controls" aria-label="Imported video navigation">
            <button type="button" className="secondary-button" onClick={() => selectCueAtOffset(-1)} disabled={!cues.length || activeCue === 0}>Previous sentence</button>
            <button type="button" className="secondary-button" onClick={replaySelectedCue} disabled={videoStatus === "error"}>Replay sentence</button>
            <button type="button" className="secondary-button" onClick={() => selectCueAtOffset(1)} disabled={!cues.length || activeCue === cues.length - 1}>Next sentence</button>
          </div>
          {duration > 0 && <input aria-label="Imported video progress" type="range" min="0" max={duration} step="0.1" value={Math.min(currentTime, duration)} onChange={(event) => seekToTime(Number(event.target.value))} />}
        </>
      )}
      {youtube && <div className="imported-video-frame" ref={youtubeFrame} />}
      {(localVideo || youtube) && currentCue && subtitleMode !== "Off" && (
        <div className="content-card" aria-label="Phụ đề đang chọn">
          {!translationOnly && <p><strong>{currentCue.text}</strong></p>}
          {showTranslation && (translatedCues[currentCue.id]
            ? <p className="transcript-translation">{translatedCues[currentCue.id]}</p>
            : <button type="button" className="text-button" disabled={translatingCue !== null}
                onClick={() => void translateCue(currentCue)}>
                {translatingCue === currentCue.id ? "Đang dịch…" : "Dịch câu này"}
              </button>)}
        </div>
      )}
      {youtube && cues.length > 0 && youtubeControlsUnavailable && <p className="media-player-status" role="status">YouTube seeking is unavailable. You can still select a sentence to study.</p>}
      {youtube && <p className="extension-caption-status" role="status">{extensionStatus === "captions" ? "Extension: visible captions connected" : extensionStatus === "connected" ? "Extension connected; waiting for a visible caption" : extensionStatus === "disabled" ? "Caption bridge disabled" : extensionStatus === "unavailable" ? "No visible caption is currently rendered" : "Optional caption bridge not connected"}</p>}
      {realLesson && (localVideo || youtube) && !cues.length && <div className="learn-subtitle-empty"><strong>No subtitles available for this video.</strong><span>Import an SRT or VTT file to start learning.</span></div>}
      {youtube && !cues.length && !realLesson && <p className="settings-help">The embed may be unavailable for private, restricted, or non-embeddable videos. Subtitle data must be imported separately.</p>}
      {warnings.length > 0 && <ul className="form-message" role="status">{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
      {translationError && <p className="form-message" role="alert">{translationError}</p>}
      {transcriptionError && <p className="form-message" role="alert">{transcriptionError}</p>}
      {cues.length > 0 && subtitleMode !== "Off" && (
        <div className="transcript-panel" aria-label="Imported transcript" ref={transcriptRef}>
          <div className="transcript-panel-heading">
            <span>{cues.length} subtitle cues</span>
            <button type="button" className="text-button" onClick={() => setFollowPlayback((value) => !value)}>{followPlayback ? "Pause auto-scroll" : "Follow playback"}</button>
          </div>
          {cues.map((cue, index) => (
            <div id={`study-cue-${cue.id}`} role="button" tabIndex={0} data-cue-index={index} className={activeCue === index ? "transcript-item active" : "transcript-item"} key={cue.id} onClick={() => seekToCue(cue, index)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); seekToCue(cue, index); } }}>
              <span>{(cue.startMs / 1000).toFixed(1)}s</span>
              <div>
                {subtitleMode !== "Translated" && subtitleMode !== "Translation only" && <strong>{subtitleMode === "Adaptive" ? cue.text.split(/(\p{L}[\p{L}\p{N}'’-]*)/u).filter(Boolean).map((part, partIndex) => /^[\p{L}\p{N}]/u.test(part) && !knownVocabulary.includes(part.toLocaleLowerCase()) ? <mark className="adaptive-unknown" key={`${cue.id}-${partIndex}`}>{part}</mark> : <span key={`${cue.id}-${partIndex}`}>{part}</span>) : cue.text}</strong>}
                {(subtitleMode === "Translated" || subtitleMode === "Translation only" || subtitleMode === "Bilingual" || subtitleMode === "Both") && (translatedCues[cue.id] ? <p className="transcript-translation">{translatedCues[cue.id]}</p> : <span className="text-button" role="button" tabIndex={0} onClick={(event) => { event.stopPropagation(); void translateCue(cue); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); void translateCue(cue); } }}>{translatingCue === cue.id ? "Translating…" : "Translate cue locally"}</span>)}
                <p>{subtitleMode === "Adaptive" ? (knownVocabulary.length ? "Unknown terms highlighted from saved vocabulary" : "Unknown — save vocabulary to personalize this view") : "Original cue boundary preserved"}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      {!localVideo && !youtube && realLesson && <div className="learn-subtitle-empty"><strong>No subtitles available for this video.</strong><span>Import an SRT or VTT file to start learning.</span></div>}
      {!localVideo && !youtube && !realLesson && <p className="settings-help">Local files stay in this browser session. The temporary video URL is revoked when replaced or when this panel unmounts.</p>}
    </section>
  );
}
