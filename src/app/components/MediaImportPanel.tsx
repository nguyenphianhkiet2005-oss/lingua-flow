"use client";

import { useCallback, useEffect, useEffectEvent, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { parseSubtitleFileName, parseSubtitleText, serializeSubtitleCues, type SubtitleCue } from "@/lib/media/subtitles";
import { parseYouTubeUrl, type LocalVideoSource, type YouTubeSource, validateLocalVideoFile } from "@/lib/media/source";
import type { SavedSentence } from "../lib/demoData";
import { captionWork, joinedCaptionAnswers, joinedCaptionGroups, joinedCaptionWork, savedCaptionTranslations, structuredCaptionTranslations, type JoinedCaptionGroup, type JoinedModelAnswer } from "@/lib/media/caption-study";
import { persistLessonRuntime, registerLessonRuntime } from "../lib/lessons";
import { getLanguagePack, readLanguagePackState } from "@/lib/ai/language-packs";
import { modelSemanticWarning, preservesSubtitleFacts, translateLocalSentence, TranslationFactMismatch } from "@/lib/ai/local-translation";
import { decodeAudioBlob, transcribeLocalAudio } from "@/lib/ai/local-transcription";
import { confirmTranscriptionCues, editTranscriptionCue } from "@/lib/media/transcription-cues";
import { ENGLISH_SPEECH_PACK, LOCAL_SPEECH_PACK } from "@/lib/ai/speech-packs";
import { createStableId } from "@/lib/domain/ids";
import { findPublisherPlayback } from "@/lib/media/publisher-lessons";
import { loadYouTubePlayerApi, YOUTUBE_PLAYING, type YouTubePlayer } from "@/lib/media/youtube-player";

import { listeningCues, type ClipAvailability, type ClipPlayback } from "@/lib/media/listening-practice";

export type LessonPlaybackControls = {
  listenToCue: (id: string) => void;
  playListeningCue: (id: string) => void;
  stopListeningCue: () => void;
  pauseForPractice: () => void;
};

type MediaImportPanelProps = {
  onCueSelect?: (cue: SubtitleCue) => void;
  onStudyCue?: (cue: SubtitleCue) => void;
  onTranscriptChange?: (cues: SubtitleCue[]) => void;
  playbackControls?: Ref<LessonPlaybackControls>;
  onActiveCueChange?: (cue: SubtitleCue) => void;
  onPlaybackStart?: () => void;
  listeningMode?: boolean;
  onClipAvailability?: (status: ClipAvailability) => void;
  onClipPlayback?: (state: ClipPlayback) => void;
  realLesson?: boolean;
  lessonId?: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  subtitleMode?: string;
  initialLocalVideo?: LocalVideoSource;
  localPlaybackOnly?: boolean;
  initialYouTubeUrl?: string;
  initialCues?: SubtitleCue[];
  initialTranslatedCues?: Record<string, string>;
  initialJoinedTranslations?: Record<string, JoinedModelAnswer>;
  knownVocabulary?: string[];
  savedSentences?: SavedSentence[];
};

export default function MediaImportPanel({ onCueSelect, onStudyCue, onTranscriptChange, playbackControls, onActiveCueChange, onPlaybackStart, listeningMode = false, onClipAvailability, onClipPlayback, realLesson = false, lessonId, sourceLanguage = "English", targetLanguage = "Vietnamese", subtitleMode = "Original", initialLocalVideo, localPlaybackOnly = false, initialYouTubeUrl, initialCues, initialTranslatedCues, initialJoinedTranslations, knownVocabulary = [], savedSentences = [] }: MediaImportPanelProps) {
  const [localVideo, setLocalVideo] = useState<LocalVideoSource | null>(() => initialLocalVideo ?? null);
  const [youtube, setYoutube] = useState<YouTubeSource | null>(() => initialYouTubeUrl ? parseYouTubeUrl(initialYouTubeUrl) : null);
  const [publisherVideoId, setPublisherVideoId] = useState<string | null>(null);
  const publisherPlayback = youtube ? findPublisherPlayback(youtube.videoId) : undefined;
  const usePublisherPlayer = !!publisherPlayback && publisherVideoId === youtube?.videoId;
  const nativeVideoUrl = localVideo?.objectUrl ?? (usePublisherPlayer ? publisherPlayback?.mediaUrl : undefined);
  const showYoutube = !!youtube && !usePublisherPlayer;
  const [youtubeInput, setYoutubeInput] = useState("");
  const [cues, setCues] = useState<SubtitleCue[]>(() => initialCues ?? []);
  const [activeCue, setActiveCue] = useState<number | null>(() => initialCues?.length ? 0 : null);
  useEffect(() => {
    onTranscriptChange?.(cues);
  }, [cues, onTranscriptChange]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [subtitleSaving, setSubtitleSaving] = useState(false);
  const [subtitleSaved, setSubtitleSaved] = useState(false);
  const [videoStatus, setVideoStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const switchPosition = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const youtubeFrame = useRef<HTMLDivElement>(null);
  const youtubePlayer = useRef<YouTubePlayer | null>(null);
  const [youtubeAttempt, setYouTubeAttempt] = useState(0);
  const [youtubeState, setYouTubeState] = useState<{ source: YouTubeSource; attempt: number; status: "ready" | "error" } | null>(null);
  const youtubeStatus = youtubeState?.source === youtube && youtubeState.attempt === youtubeAttempt ? youtubeState.status : "loading";
  const segment = useRef<{ cueId: string; start: number; end: number; started: boolean; seen: boolean; timeout: number } | null>(null);
  const finishClip = useCallback((status: ClipPlayback["status"], pause: boolean) => {
    const clip = segment.current;
    if (!clip) return;
    segment.current = null;
    window.clearTimeout(clip.timeout);
    if (pause) {
      try {
        if (videoRef.current) videoRef.current.pause();
        else youtubePlayer.current?.pauseVideo();
      } catch { status = "error"; }
    }
    onClipPlayback?.({ cueId: clip.cueId, status });
  }, [onClipPlayback]);

  const markClipPlaying = useCallback(() => {
    const clip = segment.current;
    if (!clip || clip.started) return;
    clip.started = true;
    onClipPlayback?.({ cueId: clip.cueId, status: "playing" });
  }, [onClipPlayback]);

  const observeClip = useCallback((seconds: number) => {
    const clip = segment.current;
    if (!clip?.started || !Number.isFinite(seconds)) return;
    if (seconds >= clip.start - 0.15 && seconds < clip.end) clip.seen = true;
    if (clip.seen && seconds >= clip.end) finishClip(seconds <= clip.end + 0.8 ? "completed" : "error", true);
    else if (clip.seen && seconds < clip.start - 0.25) finishClip("error", true);
  }, [finishClip]);

  useEffect(() => {
    onClipAvailability?.(showYoutube ? youtubeStatus :
      nativeVideoUrl ? (videoStatus === "idle" ? "loading" : videoStatus) : "none");
  }, [showYoutube, youtubeStatus, nativeVideoUrl, videoStatus, onClipAvailability]);
  useEffect(() => {
    if (!listeningMode) finishClip("idle", true);
  }, [listeningMode, finishClip]);
  useEffect(() => () => {
    if (segment.current) window.clearTimeout(segment.current.timeout);
    segment.current = null;
  }, []);

  const transcriptRef = useRef<HTMLDivElement>(null);
  const playbackRecorded = useRef(false);
  const [followPlayback, setFollowPlayback] = useState(true);
  const [translatedCues, setTranslatedCues] = useState<Record<string, string>>(() =>
    Object.fromEntries((initialCues ?? []).flatMap((cue) => {
      const translation = initialTranslatedCues?.[cue.id];
      return translation && preservesSubtitleFacts(cue.text, translation) && !modelSemanticWarning(cue.text, translation) ? [[cue.id, translation]] : [];
    })),
  );
  const [joinedTranslations, setJoinedTranslations] = useState<Record<string, JoinedModelAnswer>>(() => initialJoinedTranslations ?? {});
  const [joinedFailures, setJoinedFailures] = useState<Record<string, string>>({});
  const [joinedWarnings, setJoinedWarnings] = useState<Record<string, string>>({});
  const [factMismatchCues, setFactMismatchCues] = useState<Record<string, { text: string; message: string }>>({});
  const [translatingCue, setTranslatingCue] = useState<string | null>(null);
  const [translationError, setTranslationError] = useState("");
  const [autoTranslate, setAutoTranslate] = useState(false);
  const [batchRequested, setBatchRequested] = useState(false);
  const alive = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const [checkingTranslationPack, setCheckingTranslationPack] = useState(false);
  const [transcriptionState, setTranscriptionState] = useState<"idle" | "decoding" | "downloading" | "transcribing" | "error">("idle");
  const [transcriptionProgress, setTranscriptionProgress] = useState(0);
  const [preferEnglishSpeech, setPreferEnglishSpeech] = useState(true);
  const [transcriptionError, setTranscriptionError] = useState("");
  const [transcriptionDraft, setTranscriptionDraft] = useState<{ cues: SubtitleCue[]; dropped: number; sourceLanguage: string } | null>(null);
  const [draftIndex, setDraftIndex] = useState(0);
  const transcriptionBusy = transcriptionState !== "idle" && transcriptionState !== "error";
  const draftCue = transcriptionDraft?.cues[draftIndex];
  const draftRef = useRef<HTMLDivElement>(null);
  const hasDraft = transcriptionDraft !== null;
  useEffect(() => { if (hasDraft) draftRef.current?.focus(); }, [hasDraft]);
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
    if (!showYoutube || !youtube || !container) return;
    const url = new URL(youtube.embedUrl);
    url.searchParams.set("enablejsapi", "1");
    url.searchParams.set("playsinline", "1");
    url.searchParams.set("origin", window.location.origin);
    const iframe = document.createElement("iframe");
    iframe.title = "Imported YouTube video";
    iframe.src = url.href;
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    iframe.allowFullscreen = true;
    container.append(iframe);

    let disposed = false;
    let failed = false;
    let player: YouTubePlayer | undefined;
    let playbackTimer: number | undefined;
    function stopTracking() {
      window.clearInterval(playbackTimer);
      playbackTimer = undefined;
    }
    const unavailable = () => {
      if (disposed || failed) return;
      failed = true;
      window.clearTimeout(timer);
      stopTracking();
      finishClip("error", true);
      youtubePlayer.current = null;
      setYouTubeState({ source: youtube, attempt: youtubeAttempt, status: "error" });
    };
    const timer = window.setTimeout(unavailable, 18000);
    void loadYouTubePlayerApi().then((api) => {
      if (disposed || failed) return;
      player = new api.Player(iframe, {
        events: {
          onReady: ({ target }) => {
            if (disposed || failed) return;
            window.clearTimeout(timer);
            youtubePlayer.current = target;
            setYouTubeState({ source: youtube, attempt: youtubeAttempt, status: "ready" });
            if (switchPosition.current !== null) {
              const position = switchPosition.current;
              switchPosition.current = null;
              try { target.seekTo(position, true); target.pauseVideo(); } catch { /* manual playback remains available */ }
            }
          },
          onStateChange: ({ target, data }) => {
            if (disposed || failed || youtubePlayer.current !== target) return;
            stopTracking();
            const syncTranscript = () => {
              const seconds = target.getCurrentTime();
              if (Number.isFinite(seconds)) {
                observeClip(seconds);
                updateActiveCueRef.current(seconds);
              }
            };
            if (data === YOUTUBE_PLAYING) markClipPlaying();
            syncTranscript();
            if (data !== YOUTUBE_PLAYING) {
              if (data === 0 || data === 2) finishClip("error", false);
              return;
            }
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
      player?.destroy();
      iframe.remove();
    };
  }, [showYoutube, youtube, youtubeAttempt, finishClip, markClipPlaying, observeClip]);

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
        if (lessonId) registerLessonRuntime(lessonId, { localVideo: localVideo ?? undefined, cues: next, translatedCues, joinedTranslations });
        onActiveCueChange?.(cue);
        return next;
      });
    }
    window.addEventListener("message", receiveExtensionCue);
    return () => window.removeEventListener("message", receiveExtensionCue);
  }, [lessonId, localVideo, onActiveCueChange, onCueSelect, realLesson, sourceLanguage, targetLanguage, translatedCues, joinedTranslations, youtube]);

  useEffect(() => () => {
    if (localVideo) URL.revokeObjectURL(localVideo.objectUrl);
  }, [localVideo]);

  function loadVideo(file: File) {
    setError("");
    finishClip("idle", true);
    const validationError = validateLocalVideoFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    if (localVideo) URL.revokeObjectURL(localVideo.objectUrl);
    setYoutube(null);
    setPublisherVideoId(null);
    switchPosition.current = null;
    setVideoStatus("loading");
    setCurrentTime(0);
    setDuration(0);
    const nextVideo = { fileName: file.name, blob: file, objectUrl: URL.createObjectURL(file) };
    setLocalVideo(nextVideo);
    if (lessonId) registerLessonRuntime(lessonId, { localVideo: nextVideo, cues, translatedCues, joinedTranslations });
  }

  async function loadSubtitles(file: File) {
    setError("");
    const format = parseSubtitleFileName(file.name);
    if (!format) {
      setError("Choose an SRT or VTT subtitle file.");
      return;
    }
    setSubtitleSaving(true);
    setSubtitleSaved(false);
    let phase = "read";
    try {
    const result = parseSubtitleText(await file.text(), format);
    phase = "persist";
    if (!result.cues.length) { setError("Tệp không có đoạn phụ đề hợp lệ; giữ nguyên bài hiện tại."); return; }
    if (lessonId) {
      await persistLessonRuntime(lessonId, { localVideo: localVideo ?? undefined, cues: result.cues });
      setSubtitleSaved(true);
    }
    setBatchRequested(false);
    setAutoTranslate(false);
    setTranslatedCues({});
    setJoinedTranslations({});
    setJoinedFailures({});
    setJoinedWarnings({});
    setFactMismatchCues({});
    setTranslationError("");
    setCues(result.cues);
    setWarnings(result.warnings);
    setActiveCue(result.cues.length ? 0 : null);
    } catch (failure) {
      // Log only the exception type; never log user media or transcript content.
      console.warn("Subtitle import failure", phase, failure instanceof Error ? failure.name : "UnknownError");
      setError(phase === "read"
        ? "Không đọc được tệp phụ đề. Bài hiện tại được giữ nguyên; hãy chọn lại tệp."
        : "Không lưu được phụ đề trên thiết bị. Bài hiện tại được giữ nguyên; hãy thử nhập lại.");
    } finally { setSubtitleSaving(false); }
  }

  const pack = getLanguagePack("en-vi-optima-mt");
  const canTranslate = sourceLanguage === pack?.sourceLanguage && targetLanguage === pack?.targetLanguage;
  const currentCue = activeCue === null ? undefined : cues[activeCue];
  const upcomingCue = activeCue === null ? undefined : cues[activeCue + 1];
  const translationOnly = subtitleMode === "Translated" || subtitleMode === "Translation only";
  const savedCaptions = useMemo(() => savedCaptionTranslations(cues, savedSentences, lessonId, sourceLanguage, targetLanguage), [cues, savedSentences, lessonId, sourceLanguage, targetLanguage]);
  const modelCaptions = useMemo(() => canTranslate ? translatedCues : {}, [canTranslate, translatedCues]);
  const ruleCaptions = useMemo(() => structuredCaptionTranslations(cues, sourceLanguage, targetLanguage), [cues, sourceLanguage, targetLanguage]);
  const groups = useMemo(() => joinedCaptionGroups(cues, sourceLanguage, targetLanguage), [cues, sourceLanguage, targetLanguage]);
  const groupByCue = useMemo(() => new Map(groups.flatMap(group => group.cueIds.map(id => [id, group] as const))), [groups]);
  // Previously cached fragment suggestions are retained on disk, but are not
  // displayed as if they independently translated a recognized complete sentence.
  const automaticCaptions = useMemo(() => Object.fromEntries(Object.entries({ ...modelCaptions, ...ruleCaptions }).filter(([id]) => !groupByCue.has(id))), [modelCaptions, ruleCaptions, groupByCue]);
  const individualFailures = useMemo(() => canTranslate ? Object.fromEntries(Object.entries(factMismatchCues).filter(([id]) => !groupByCue.has(id))) : {}, [canTranslate, factMismatchCues, groupByCue]);
  const work = useMemo(() => captionWork(cues, automaticCaptions, savedCaptions, individualFailures), [cues, automaticCaptions, savedCaptions, individualFailures]);
  const groupAnswers = useMemo(() => joinedCaptionAnswers(groups, savedSentences, joinedTranslations, lessonId, sourceLanguage, targetLanguage), [groups, savedSentences, joinedTranslations, lessonId, sourceLanguage, targetLanguage]);
  const joinedWork = useMemo(() => joinedCaptionWork(work.pending, groups, groupAnswers, joinedFailures), [work.pending, groups, groupAnswers, joinedFailures]);
  const currentGroup = currentCue ? groupByCue.get(currentCue.id) : undefined;
  const batchRunning = batchRequested && canTranslate && joinedWork.pending.length > 0;
  const showTranslation = autoTranslate || batchRunning || translationOnly || subtitleMode === "Bilingual" || subtitleMode === "Both";
  function captionFor(cue: SubtitleCue) {
    const saved = savedCaptions[cue.id];
    if (saved) return saved.blocked ? "" : saved.text;
    return automaticCaptions[cue.id] ?? "";
  }
  function captionLabel(cue: SubtitleCue) {
    const saved = savedCaptions[cue.id];
    if (saved?.origin === "learner") return "Bản dịch bạn nhập · chưa xác minh";
    if (saved?.origin === "rule" || (!saved && ruleCaptions[cue.id])) return "Bản dịch theo cấu trúc · chưa xác minh";
    return "Gợi ý mô hình · chưa xác minh";
  }
  function captionWarning(cue: SubtitleCue) {
    if (savedCaptions[cue.id]?.blocked) return "Bản dịch đã lưu không giữ đúng dữ kiện; hãy chỉnh trong Học câu.";
    if (!captionFor(cue) && individualFailures[cue.id]?.text === cue.text && canTranslate) return individualFailures[cue.id].message;
    return "";
  }

  function renderGroupTranslation(group: JoinedCaptionGroup) {
    const answer = groupAnswers[group.key];
    const label = `Câu đầy đủ · ${(group.startMs / 1000).toFixed(1)}–${(group.endMs / 1000).toFixed(1)}s`;
    if (answer?.blocked || (!answer && joinedFailures[group.key] === group.text)) return <span className="caption-origin">{label} · bản dịch không giữ đúng dữ kiện; chọn Học câu để chỉnh câu đầy đủ. {joinedFailures[group.key] === group.text ? joinedWarnings[group.key] : ""}</span>;
    if (!answer?.text) return null;
    return <span className="joined-caption-translation"><small className="caption-origin">{label} · {answer.origin === "learner" ? "bạn nhập" : answer.origin === "rule" ? "theo cấu trúc" : "gợi ý mô hình"} · chưa xác minh</small><span lang="vi">{answer.text}</span></span>;
  }

  async function enableAutomaticTranslation(batch = false) {
    if (!pack || !canTranslate || checkingTranslationPack) return;
    if (!joinedWork.pending.length) { setAutoTranslate(!batch); return; }
    setCheckingTranslationPack(true);
    setTranslationError("");
    try {
      const state = await readLanguagePackState(pack.packId).catch(() => undefined);
      if (state?.status !== "ready" && !window.confirm(`Tải gói dịch Anh–Việt khoảng ${pack.requiredDownloadMiB.toFixed(0)} MiB để tự dịch phụ đề trên thiết bị?`)) return;
      setAutoTranslate(!batch);
      setBatchRequested(batch);
    } finally {
      setCheckingTranslationPack(false);
    }
  }

  const saveCueTranslation = useEffectEvent((cue: SubtitleCue, translation: string) => {
    if (!alive.current || !canTranslate || !cues.some((item) => item.id === cue.id && item.text === cue.text)) return;
    const next = { ...translatedCues, [cue.id]: translation };
    setTranslatedCues(next);
    if (lessonId) registerLessonRuntime(lessonId, { localVideo: localVideo ?? undefined, cues, translatedCues: next, joinedTranslations });
  });

  const saveJoinedTranslation = useEffectEvent((group: JoinedCaptionGroup, translation: string) => {
    if (!alive.current || !canTranslate || !groups.some(item => item.key === group.key && item.text === group.text)) return;
    const next = { ...joinedTranslations, [group.key]: { sourceText: group.text, translation, sourceLanguage, targetLanguage } };
    setJoinedTranslations(next);
    if (lessonId) registerLessonRuntime(lessonId, { localVideo: localVideo ?? undefined, cues, translatedCues, joinedTranslations: next });
  });

  useEffect(() => {
    if ((!autoTranslate && !batchRunning) || !canTranslate || !showTranslation || translatingCue || translationError || listeningMode || subtitleMode === "Off") return;
    const cue = batchRunning ? joinedWork.pending[0] : [currentCue, upcomingCue].find((item) => item && joinedWork.pending.includes(item));
    if (!cue) return;
    const group = groupByCue.get(cue.id);
    const timer = window.setTimeout(() => {
      setTranslatingCue(group?.key ?? cue.id);
      void translateLocalSentence({ sentence: group?.text ?? cue.text, sourceLanguage, targetLanguage })
        .then(({ translation }) => group ? saveJoinedTranslation(group, translation) : saveCueTranslation(cue, translation))
        .catch((error: unknown) => {
          if (!alive.current) return;
          if (error instanceof TranslationFactMismatch) {
            if (group) {
              setJoinedFailures(current => ({ ...current, [group.key]: group.text }));
              setJoinedWarnings(current => ({ ...current, [group.key]: error.message }));
            }
            else setFactMismatchCues((current) => ({ ...current, [cue.id]: { text: cue.text, message: error.message } }));
            return;
          }
          setTranslationError("Chưa dịch được phụ đề. Hãy thử lại.");
          setAutoTranslate(false);
          setBatchRequested(false);
        })
        .finally(() => { if (alive.current) setTranslatingCue(null); });
    }, cue === currentCue ? 0 : 250);
    return () => window.clearTimeout(timer);
  }, [autoTranslate, batchRunning, canTranslate, currentCue, upcomingCue, showTranslation, sourceLanguage, targetLanguage, joinedWork.pending, groupByCue, translatingCue, translationError, listeningMode, subtitleMode]);

  async function generateSubtitles() {
    if (!localVideo?.blob) {
      setTranscriptionError("Automatic subtitles are available for local video or audio files only. Import an SRT/VTT file for YouTube lessons.");
      return;
    }
    if (transcriptionBusy || transcriptionDraft) return;
    const englishModel = sourceLanguage === "English" && preferEnglishSpeech;
    const speechPack = englishModel ? ENGLISH_SPEECH_PACK : LOCAL_SPEECH_PACK;
    if (!window.confirm(`Tạo bản nháp phụ đề trên thiết bị này bằng ${englishModel ? "Whisper tiếng Anh" : "Whisper đa ngôn ngữ"}? Tệp không được gửi đi. Lần đầu cần tải khoảng ${speechPack.requiredDownloadMiB.toFixed(1)} MiB.`)) return;
    setTranscriptionError("");
    setTranscriptionProgress(0);
    setTranscriptionState("decoding");
    try {
      const audio = await decodeAudioBlob(localVideo.blob);
      if (!alive.current) return;
      setTranscriptionState("downloading");
      const result = await transcribeLocalAudio({
        audio,
        sourceLanguage,
        englishModel,
        onProgress: (progress) => {
          if (!alive.current) return;
          if (progress.status === "inference") setTranscriptionState("transcribing");
          if (typeof progress.progress === "number") setTranscriptionProgress(Math.round(progress.progress));
        },
      });
      if (!alive.current) return;
      if (!result.cues.length) throw new Error("AI chưa nhận dạng được lời thoại có mốc thời gian hợp lệ trong tệp này.");
      setDraftIndex(0);
      setTranscriptionDraft({ cues: result.cues, dropped: result.dropped, sourceLanguage });
    } catch (transcriptionFailure) {
      if (!alive.current) return;
      setTranscriptionError(transcriptionFailure instanceof Error ? transcriptionFailure.message : "Unable to generate local subtitles.");
      setTranscriptionState("error");
      return;
    }
    setTranscriptionState("idle");
    setTranscriptionProgress(100);
  }

  function applyTranscriptionDraft() {
    if (!transcriptionDraft || transcriptionDraft.sourceLanguage !== sourceLanguage) return;
    const next = confirmTranscriptionCues(transcriptionDraft.cues);
    if (!next) return;
    finishClip("idle", true);
    videoRef.current?.pause();
    setBatchRequested(false);
    setAutoTranslate(false);
    setTranslatedCues({});
    setJoinedTranslations({});
    setJoinedFailures({});
    setJoinedWarnings({});
    setFactMismatchCues({});
    setTranslationError("");
    setCues(next);
    setActiveCue(0);
    onCueSelect?.(next[0]);
    onActiveCueChange?.(next[0]);
    setWarnings(["Phụ đề AI do người học chấp nhận; chưa được xác minh độc lập."]);
    if (lessonId) registerLessonRuntime(lessonId, { localVideo: localVideo ?? undefined, cues: next });
    setTranscriptionDraft(null);
  }

  function listenDraftCue() {
    if (!draftCue || !videoRef.current || videoStatus !== "ready") return;
    finishClip("idle", true);
    videoRef.current.currentTime = draftCue.startMs / 1000;
    void videoRef.current.play().catch(() => setTranscriptionError("Không phát được đoạn này. Hãy thử điều khiển video."));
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
    finishClip("idle", true);
    setPublisherVideoId(null);
    switchPosition.current = null;
    setYoutube(source);
  }

  function switchPlayer(toPublisher: boolean) {
    if (!youtube || !publisherPlayback) return;
    finishClip("idle", true);
    if (videoRef.current) videoRef.current.pause();
    else youtubePlayer.current?.pauseVideo();
    switchPosition.current = currentTime;
    setDuration(0);
    setError("");
    setVideoStatus("loading");
    setPublisherVideoId(toPublisher ? youtube.videoId : null);
    if (!toPublisher) setYouTubeAttempt(attempt => attempt + 1);
  }

  function seekToCue(cue: SubtitleCue, index: number, selectForStudy = true) {
    finishClip("idle", true);
    setActiveCue(index);
    if (selectForStudy) onCueSelect?.(cue);
    if (videoRef.current) {
      videoRef.current.currentTime = cue.startMs / 1000;
      void videoRef.current.play().catch(() => undefined);
    } else if (youtube) {
      const seconds = cue.startMs / 1000;
      if (youtubePlayer.current) {
        youtubePlayer.current.seekTo(seconds, true);
        youtubePlayer.current.playVideo();
      }
    }
  }

  useImperativeHandle(playbackControls, () => ({
    listenToCue(id) {
      const index = cues.findIndex((cue) => cue.id === id);
      if (index >= 0) seekToCue(cues[index], index, false);
    },
    playListeningCue(id) {
      finishClip("idle", true);
      const cue = listeningCues(cues).find(item => item.id === id);
      const video = videoRef.current;
      const player = youtubePlayer.current;
      if (!listeningMode || !cue || (video ? videoStatus !== "ready" || !Number.isFinite(video.duration) || cue.endMs > (video.duration + 0.1) * 1000 :
        youtubeStatus !== "ready" || !player || typeof player.pauseVideo !== "function")) {
        onClipPlayback?.({ cueId: id, status: "error" });
        return;
      }
      const clip = { cueId: id, start: cue.startMs / 1000, end: cue.endMs / 1000, started: false, seen: false,
        timeout: window.setTimeout(() => finishClip("error", true), cue.endMs - cue.startMs + 15000) };
      segment.current = clip;
      onClipPlayback?.({ cueId: id, status: "starting" });
      try {
        if (video) {
          video.currentTime = clip.start;
          void video.play().then(() => { if (segment.current === clip) { markClipPlaying(); observeClip(video.currentTime); } }).catch(() => { if (segment.current === clip) finishClip("error", false); });
        } else if (player) {
          player.seekTo(clip.start, true);
          player.playVideo();
        }
      } catch { finishClip("error", true); }
    },
    stopListeningCue() { finishClip("idle", true); },
    pauseForPractice() {
      finishClip("idle", true);
      if (videoRef.current) videoRef.current.pause();
      else youtubePlayer.current?.pauseVideo?.();
    },
  }));

  function updateActiveCue(seconds = videoRef.current?.currentTime ?? 0) {
    setCurrentTime(seconds);
    const index = cues.findIndex((cue) => seconds * 1000 >= cue.startMs && seconds * 1000 < cue.endMs);
    if (index >= 0) {
      setActiveCue(index);
      onActiveCueChange?.(cues[index]);
    } else {
      setActiveCue(null);
    }
  }

  function seekToTime(seconds: number) {
    if (!videoRef.current || !Number.isFinite(seconds)) return;
    videoRef.current.currentTime = Math.max(0, Math.min(seconds, duration || seconds));
    updateActiveCue(videoRef.current.currentTime);
  }

  function selectCueAtOffset(offset: number) {
    if (!cues.length) return;
    const currentIndex = activeCue ?? (offset > 0 ? -1 : 0);
    const nextIndex = Math.max(0, Math.min(currentIndex + offset, cues.length - 1));
    seekToCue(cues[nextIndex], nextIndex);
  }

  function replaySelectedCue() {
    if (activeCue !== null && cues[activeCue]) {
      seekToCue(cues[activeCue], activeCue);
      return;
    }
    if (cues[0]) seekToCue(cues[0], 0);
  }

  return (
    <section className="content-card media-import-card" aria-labelledby="media-import-title">
      <h2 className="sr-only" id="media-import-title">Video và phụ đề</h2>
      {localPlaybackOnly && <p className="settings-help" role="status">Đang học từ tệp trên thiết bị. Link YouTube chỉ để tham chiếu; mốc phụ đề và bài luyện chỉ dành cho tệp này. {localVideo ? "Muốn học tệp khác, tạo bài mới." : "Tệp không còn khả dụng; bạn vẫn có thể học lời thoại đã lưu hoặc tạo bài mới từ thư viện."}</p>}
      <details className="learn-media-options" open={(!localVideo && !youtube) || (!!localVideo && cues.length === 0) ? true : undefined}>
      <summary>Tùy chọn video và phụ đề</summary>
      <div className="form-grid">
        {!localPlaybackOnly && <label>{realLesson ? "Replace video" : "Local video"}
          <input type="file" accept="video/*,audio/*,.mp4,.webm,.ogg,.mov,.m4v,.mp3,.wav,.m4a,.aac" disabled={transcriptionBusy || hasDraft || subtitleSaving} onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) loadVideo(file);
            event.currentTarget.value = "";
          }} />
        </label>}
        <label>{realLesson ? "Import subtitles" : "Subtitles"}
          <input type="file" accept=".srt,.vtt,text/vtt,application/x-subrip" disabled={transcriptionBusy || hasDraft || subtitleSaving} onChange={(event) => {
            const input = event.currentTarget;
            const file = input.files?.[0];
            if (file) void loadSubtitles(file).finally(() => { input.value = ""; });
          }} />
        </label>
      </div>
      {localVideo && <div className="media-subtitle-actions">
        {sourceLanguage === "English" && <label>Mô hình nhận dạng
          <select value={preferEnglishSpeech ? "english" : "multilingual"} disabled={transcriptionBusy || hasDraft || subtitleSaving} onChange={event => setPreferEnglishSpeech(event.target.value === "english")}>
            <option value="english">Whisper tiếng Anh (thử nghiệm)</option>
            <option value="multilingual">Whisper đa ngôn ngữ</option>
          </select>
        </label>}
        <button type="button" className="secondary-button" onClick={() => void generateSubtitles()} disabled={transcriptionBusy || hasDraft || subtitleSaving}>Tạo phụ đề bằng AI</button>
        {transcriptionState === "decoding" && <span role="status">Đang đọc âm thanh…</span>}
        {transcriptionState === "downloading" && <span role="status">Đang tải mô hình · {transcriptionProgress}%</span>}
        {transcriptionState === "transcribing" && <span role="status">AI đang nhận dạng lời thoại…</span>}
        {cues.length > 0 && <>
          <button type="button" className="text-button" onClick={() => downloadSubtitles("srt")}>Xuất SRT</button>
          <button type="button" className="text-button" onClick={() => downloadSubtitles("vtt")}>Xuất VTT</button>
        </>}
      </div>}
      {!realLesson && <form className="form-grid" onSubmit={(event) => { event.preventDefault(); loadYouTube(); }}>
        <label>YouTube URL
          <input value={youtubeInput} disabled={transcriptionBusy || hasDraft || subtitleSaving} onChange={(event) => setYoutubeInput(event.target.value)} placeholder="https://www.youtube.com/watch?v=..." inputMode="url" />
        </label>
        <button className="secondary-button" type="submit" disabled={transcriptionBusy || hasDraft || subtitleSaving}>Load supported embed</button>
      </form>}
      </details>
      {error && <p className="form-message" role="alert">{error}</p>}
      {!listeningMode && transcriptionDraft && draftCue && (
        <div ref={draftRef} tabIndex={-1} className="caption-batch" role="region" aria-label="Kiểm tra phụ đề AI">
          <strong>Kiểm tra bản nháp phụ đề AI</strong>
          <p className="settings-help">AI có thể nghe sai. Nghe lại và sửa lời thoại trước khi dùng; phụ đề cũ chưa bị thay đổi. Bản nháp chỉ tồn tại trong phiên này.</p>
          <p role="status">{transcriptionDraft.cues.length} đoạn có mốc hợp lệ{transcriptionDraft.dropped ? ` · Bỏ qua ${transcriptionDraft.dropped} đoạn không có mốc hợp lệ` : ""}.</p>
          <div className="form-grid">
            <label>Đoạn cần kiểm tra
              <select value={draftIndex} onChange={event => setDraftIndex(Number(event.target.value))}>
                {transcriptionDraft.cues.map((cue, index) => <option value={index} key={cue.id}>{index + 1} · {(cue.startMs / 1000).toFixed(1)}s – {(cue.endMs / 1000).toFixed(1)}s</option>)}
              </select>
            </label>
            <label>Lời thoại AI nhận dạng
              <textarea rows={3} value={draftCue.text} onChange={event => setTranscriptionDraft(current => current ? { ...current, cues: editTranscriptionCue(current.cues, draftCue.id, event.target.value) } : null)} />
            </label>
          </div>
          {transcriptionDraft.sourceLanguage !== sourceLanguage && <p role="alert">Ngôn ngữ nguồn đã thay đổi. Hủy bản nháp và tạo lại với ngôn ngữ đúng.</p>}
          <div className="media-player-controls">
            <button type="button" className="secondary-button" disabled={videoStatus !== "ready"} onClick={listenDraftCue}>Nghe từ mốc này</button>
            <button type="button" className="secondary-button" disabled={draftIndex === 0} onClick={() => setDraftIndex(index => index - 1)}>Đoạn trước</button>
            <button type="button" className="secondary-button" disabled={draftIndex === transcriptionDraft.cues.length - 1} onClick={() => setDraftIndex(index => index + 1)}>Đoạn sau</button>
            <button type="button" className="secondary-button" disabled={transcriptionDraft.sourceLanguage !== sourceLanguage || transcriptionDraft.cues.some(cue => !cue.text.trim())} onClick={applyTranscriptionDraft}>{cues.length ? "Thay phụ đề bằng bản đã chỉnh" : "Dùng phụ đề này để học"}</button>
            <button type="button" className="text-button" onClick={() => { videoRef.current?.pause(); setTranscriptionDraft(null); }}>Hủy bản nháp</button>
          </div>
        </div>
      )}
      {publisherPlayback && <div className="media-player-controls">
        <button type="button" className="secondary-button" onClick={() => switchPlayer(!usePublisherPlayer)}>
          {usePublisherPlayer ? "Quay lại YouTube" : "Phát từ NASA"}
        </button>
        <a className="text-button" href={publisherPlayback.sourceUrl} target="_blank" rel="noopener noreferrer">Nguồn video NASA</a>
      </div>}
      {nativeVideoUrl && (
        <>
          <video
            key={nativeVideoUrl}
            ref={videoRef}
            className="imported-video"
            controls
            playsInline
            preload="metadata"
            src={nativeVideoUrl}
            onPlay={() => {
              if (!playbackRecorded.current) {
                playbackRecorded.current = true;
                onPlaybackStart?.();
              }
            }}
            onLoadStart={() => setVideoStatus("loading")}
            onLoadedMetadata={(event) => {
              const video = event.currentTarget;
              setDuration(video.duration);
              if (switchPosition.current !== null) {
                video.currentTime = Math.min(switchPosition.current, video.duration);
                switchPosition.current = null;
              }
              setVideoStatus("ready");
            }}
            onPlaying={markClipPlaying}
            onPause={(event) => {
              const clip = segment.current;
              if (clip?.seen && event.currentTarget.currentTime >= clip.end - 0.05) finishClip("completed", false);
              else finishClip("error", false);
            }}
            onTimeUpdate={(event) => {
              observeClip(event.currentTarget.currentTime);
              updateActiveCue(event.currentTarget.currentTime);
            }}
            onEnded={() => finishClip("error", false)}
            onError={() => {
              finishClip("error", false);
              setVideoStatus("error");
              setError(usePublisherPlayer ? "Không tải được video từ NASA. Quay lại YouTube hoặc tiếp tục học từ phụ đề." : "This media could not be decoded by the browser. Try a playable MP4, WebM, OGG, MOV, M4V, MP3, WAV, or M4A file.");
            }}
            aria-label={localVideo?.fileName ?? publisherPlayback?.title}
          />
          <div className="media-player-status" role="status">
            {videoStatus === "loading" && "Loading video metadata…"}
            {videoStatus === "ready" && currentTime.toFixed(0) + "s / " + duration.toFixed(0) + "s"}
            {videoStatus === "error" && "Video playback unavailable"}
          </div>
          {duration > 0 && <input aria-label="Imported video progress" type="range" min="0" max={duration} step="0.1" value={Math.min(currentTime, duration)} onChange={(event) => seekToTime(Number(event.target.value))} />}
        </>
      )}
      {showYoutube && youtube && (
        <>
          <div className="imported-video-frame" ref={youtubeFrame} />
          <div className="media-player-status" role="status">
            {youtubeStatus === "loading" && "Đang kết nối trình phát YouTube… Bạn vẫn có thể chọn câu để học."}
            {youtubeStatus === "ready" && "Đã kết nối điều khiển video."}
            {youtubeStatus === "error" && "Không thể điều khiển video YouTube trong trang này. Bạn vẫn có thể học từ phụ đề."}
          </div>
          {youtubeStatus === "error" && (
            <div className="media-player-controls">
              <button type="button" className="secondary-button" onClick={() => setYouTubeAttempt((attempt) => attempt + 1)}>Thử kết nối lại video</button>
              <a className="secondary-button" href={`https://www.youtube.com/watch?v=${youtube.videoId}&t=${Math.floor((currentCue?.startMs ?? 0) / 1000)}s`} target="_blank" rel="noopener noreferrer">Mở trên YouTube (tab mới)</a>
            </div>
          )}
        </>
      )}
      {!listeningMode && (localVideo || youtube) && cues.length > 0 && (
        <div className="media-player-controls" role="group" aria-label="Điều khiển theo câu">
          <button type="button" className="secondary-button" onClick={() => selectCueAtOffset(-1)} disabled={activeCue === 0 || (!!nativeVideoUrl && videoStatus === "error")}>Câu trước</button>
          <button type="button" className="secondary-button" onClick={replaySelectedCue} disabled={(showYoutube && youtubeStatus !== "ready") || (!!nativeVideoUrl && videoStatus !== "ready")}>Nghe lại câu</button>
          <button type="button" className="secondary-button" onClick={() => selectCueAtOffset(1)} disabled={activeCue === cues.length - 1 || (!!nativeVideoUrl && videoStatus === "error")}>Câu sau</button>
        </div>
      )}
      {!listeningMode && (localVideo || youtube) && cues.length > 0 && subtitleMode !== "Off" && (
        <div className="study-caption" aria-label="Phụ đề đang phát">
          {currentCue && (!translationOnly || !showTranslation || !captionFor(currentCue)) && <p><strong>{currentCue.text}</strong></p>}
          {currentCue && showTranslation && captionFor(currentCue) && <p className="transcript-translation">{captionFor(currentCue)} <small className="caption-origin">{captionLabel(currentCue)}</small></p>}
          {currentGroup && showTranslation && renderGroupTranslation(currentGroup)}
          {currentCue && showTranslation && !captionFor(currentCue) && (captionWarning(currentCue) || ((!currentGroup || (!groupAnswers[currentGroup.key] && joinedFailures[currentGroup.key] !== currentGroup.text)) && (autoTranslate || batchRunning))) && <p className="settings-help">
            {captionWarning(currentCue) || "Đang chuẩn bị dòng tiếng Việt…"}
          </p>}
          {canTranslate && (
            <button type="button" className="text-button" aria-pressed={autoTranslate} disabled={checkingTranslationPack || batchRunning}
              onClick={() => autoTranslate ? setAutoTranslate(false) : void enableAutomaticTranslation()}>
              {autoTranslate ? "Dừng tự dịch phụ đề" : "Bật phụ đề tiếng Việt"}
            </button>
          )}
          {!canTranslate && <p className="settings-help">Cặp {sourceLanguage} → {targetLanguage} chưa có dịch phụ đề tự động.</p>}
          {currentCue && <button type="button" className="secondary-button" onClick={() => (onStudyCue ?? onCueSelect)?.(currentCue)}>Học câu này</button>}
        </div>
      )}
      {youtube && extensionStatus !== "disconnected" && <p className="extension-caption-status" role="status">{extensionStatus === "captions" ? "Extension: visible captions connected" : extensionStatus === "connected" ? "Extension connected; waiting for a visible caption" : extensionStatus === "disabled" ? "Caption bridge disabled" : "No visible caption is currently rendered"}</p>}
      {realLesson && (localVideo || youtube) && !cues.length && <div className="learn-subtitle-empty"><strong>No subtitles available for this video.</strong><span>{localVideo ? "Chọn Tạo phụ đề bằng AI hoặc mở tệp SRT/VTT để bắt đầu." : "Mở tệp SRT hoặc VTT để bắt đầu học."}</span></div>}
      {youtube && !cues.length && !realLesson && <p className="settings-help">The embed may be unavailable for private, restricted, or non-embeddable videos. Subtitle data must be imported separately.</p>}
      {subtitleSaving && <p role="status">Đang lưu phụ đề trên thiết bị…</p>}
      {subtitleSaved && <p role="status">Đã lưu phụ đề trên thiết bị.</p>}
      {warnings.length > 0 && <ul className="form-message" role="status">{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
      {translationError && <p className="form-message" role="alert">{translationError}</p>}
      {transcriptionError && <p className="form-message" role="alert">{transcriptionError}</p>}
      {!listeningMode && cues.length > 0 && subtitleMode !== "Off" && (
        <section className="caption-batch" aria-label="Dịch toàn bộ phụ đề">
          <strong>Dịch toàn bộ phụ đề</strong>
          <p className="settings-help">Bản dịch đã lưu từ đúng câu được ưu tiên. Các câu Anh–Việt khớp cấu trúc hẹp có gợi ý ngay, không tải mô hình; còn lại cần mô hình cục bộ. Cả hai đều chưa xác minh. Câu ghép giữ nguyên các đoạn gốc và có một bản dịch cho cả khoảng thời gian.</p>
          <p role="status" aria-live="polite">{work.available}/{cues.length} đoạn có bản dịch{joinedWork.covered > 0 ? ` · ${joinedWork.covered} đoạn thuộc câu đầy đủ có bản dịch` : ""} · {canTranslate ? work.blocked + joinedWork.blocked : 0} cần chỉnh · {joinedWork.pending.length} chưa dịch{batchRunning ? " · Đang dịch lần lượt…" : ""}</p>
          {canTranslate ? <div className="media-player-controls">
            {batchRunning ? <button type="button" className="secondary-button" onClick={() => setBatchRequested(false)}>Tạm dừng dịch</button> :
              <button type="button" className="secondary-button" disabled={checkingTranslationPack || !!translatingCue || !joinedWork.pending.length} onClick={() => void enableAutomaticTranslation(true)}>{translationError ? "Thử lại dịch phụ đề" : work.available || work.blocked || joinedWork.covered || joinedWork.blocked ? "Dịch các đoạn còn lại" : "Dịch toàn bộ"}</button>}
            {translatingCue && !batchRunning && !autoTranslate && <small role="status">Đang hoàn tất đoạn hiện tại…</small>}
          </div> : <p className="settings-help">Cặp {sourceLanguage} → {targetLanguage} chưa có mô hình dịch tự động được hỗ trợ. Bạn vẫn có thể lưu bản dịch tự nhập.</p>}
          {work.blocked + joinedWork.blocked > 0 && canTranslate && <p className="settings-help">Các đoạn bị chặn giữ nguyên câu gốc. Chọn đoạn để chỉnh và lưu trong Học câu.</p>}
          {!showTranslation && <p className="settings-help">Chọn Song ngữ trong Ngôn ngữ và phụ đề để xem các bản dịch đã lưu.</p>}
        </section>
      )}
      {!listeningMode && cues.length > 0 && subtitleMode !== "Off" && (
        <div className="transcript-panel" aria-label="Imported transcript" ref={transcriptRef}>
          <div className="transcript-panel-heading">
            <h2>Transcript <small>{cues.length} đoạn</small></h2>
            <button type="button" className="text-button" aria-pressed={followPlayback} onClick={() => setFollowPlayback((value) => !value)}>{followPlayback ? "Dừng tự cuộn" : "Theo video"}</button>
          </div>
          {cues.some(cue => cue.origin === "pasted-start") && <p className="settings-help">Bản chép lời do bạn dán · mốc kết thúc ước tính; có thể hiển thị lâu hơn lời nói thật.</p>}
          {cues.some(cue => cue.origin === "local-asr") && <p className="settings-help">Phụ đề nhận dạng AI trên thiết bị · chưa xác minh độc lập.</p>}
          {cues.map((cue, index) => (
            <button id={`study-cue-${cue.id}`} type="button" data-cue-index={index} className={activeCue === index ? "transcript-item active" : "transcript-item"} key={cue.id} onClick={() => seekToCue(cue, index)}>
              <span>{(cue.startMs / 1000).toFixed(1)}s</span>
              <span className="transcript-cue-copy">
                {(!translationOnly || !showTranslation || !captionFor(cue)) && <strong>{subtitleMode === "Adaptive" ? cue.text.split(/(\p{L}[\p{L}\p{N}''-]*)/u).filter(Boolean).map((part, partIndex) => /^[\p{L}\p{N}]/u.test(part) && !knownVocabulary.includes(part.toLocaleLowerCase()) ? <mark className="adaptive-unknown" key={`${cue.id}-${partIndex}`}>{part}</mark> : <span key={`${cue.id}-${partIndex}`}>{part}</span>) : cue.text}</strong>}
                {showTranslation && captionFor(cue) && <span className="transcript-translation">{captionFor(cue)} <small className="caption-origin">{captionLabel(cue)}</small></span>}
                {showTranslation && groupByCue.get(cue.id)?.cueIds[0] === cue.id && renderGroupTranslation(groupByCue.get(cue.id)!)}
                {showTranslation && groupByCue.get(cue.id) && groupByCue.get(cue.id)?.cueIds[0] !== cue.id && groupAnswers[groupByCue.get(cue.id)!.key]?.text && <small className="caption-origin">Thuộc câu đầy đủ ở {(groupByCue.get(cue.id)!.startMs / 1000).toFixed(1)}s</small>}
                {showTranslation && captionWarning(cue) && <small className="caption-origin">{captionWarning(cue)}</small>}
              </span>
            </button>
          ))}
        </div>
      )}
      {!localVideo && !youtube && realLesson && !cues.length && <div className="learn-subtitle-empty"><strong>No subtitles available for this video.</strong><span>Import an SRT or VTT file to start learning.</span></div>}
      {!localVideo && !youtube && !realLesson && <p className="settings-help">Local files stay in this browser session. The temporary video URL is revoked when replaced or when this panel unmounts.</p>}
    </section>
  );
}
