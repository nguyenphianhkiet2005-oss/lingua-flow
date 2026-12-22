"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { BookOpen, FileText, Languages, Play, Plus, Search, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import AppShell from "./AppShell";
import CatMascot from "./CatMascot";
import { initialSettings, languages, STORAGE_KEYS } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";
import { parseYouTubePlaylistUrl, parseYouTubeVideoPlaylistUrl, parseYouTubeUrl, validateLocalVideoFile } from "../../lib/media/source";
import { PLAYLIST_SESSION_KEY, readPlaylistSession, selectPlaylistEntry, type PlaylistSession } from "../../lib/media/playlist-session";
import YouTubePlaylistPicker from "./YouTubePlaylistPicker";
import TranscriptPasteForm from "./TranscriptPasteForm";
import { readSubtitleImport } from "../../lib/media/subtitle-import";
import { findPublisherLesson, findPublisherPageLessons, publisherLessons } from "../../lib/media/publisher-lessons";
import type { SubtitleCue } from "../../lib/media/subtitles";
import { resolveCaptionLanguage } from "../../lib/media/caption-language";
import { createStableId } from "../../lib/domain/ids";
import { buildLessonOverview } from "../../lib/media/lesson-overview";
import { cacheLessonRuntime, persistNewLocalLesson, getLessonRuntime, hydrateLessonRuntime, initialLessons, LESSONS_STORAGE_KEY, readLessons, registerLessonRuntime, type LessonRecord } from "../lib/lessons";

type CaptionChoice = {
  videoId: string;
  playlist?: PlaylistSession;
  requestedLanguage: string;
  targetLanguage: string;
  actualLanguage: string;
  lesson?: LessonRecord;
  cues?: SubtitleCue[];
  generatedFromAudio?: boolean;
};

const videoErrors: Record<string, string> = {
  invalid_video: "Đường dẫn chưa có mã video YouTube hợp lệ.",
  catalog_only: "Video này chưa có nguồn phụ đề được kết nối. Bạn có thể thử một video có sẵn bên dưới.",
  no_captions: "Chưa tìm thấy phụ đề để tạo bài cho video này. Hãy thử một video công khai khác có phụ đề.",
  busy: "Dịch vụ phụ đề đang bận hoặc đã hết lượt. Hãy thử lại sau.",
  audio_unavailable: "AI chưa nhận dạng được lời nói cho video này.",
  audio_expired: "Thời gian chuẩn bị bài đã hết.",
  source_unavailable: "Chưa tải được phụ đề từ nguồn gốc. Hãy thử lại sau ít phút.",
};

const audioJobPrefix = "linguaflow:audio-job:";
const audioJobChange = "linguaflow:audio-job-change";

// A monotonic deadline belongs to the async preparation event, not to render.
function audioPollDeadline() { return performance.now() + 180000; }
function audioPollHasTime(deadline: number) { return performance.now() < deadline; }

function readAudioJob(key: string) {
  try {
    return window.sessionStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

function pendingVideoId() {
  try {
    for (let index = window.sessionStorage.length - 1; index >= 0; index--) {
      const key = window.sessionStorage.key(index);
      if (!key?.startsWith(audioJobPrefix)) continue;
      const id = key.slice(audioJobPrefix.length);
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
    }
  } catch {
    return null;
  }
  return null;
}

function subscribeToAudioJobs(listener: () => void) {
  window.addEventListener(audioJobChange, listener);
  return () => window.removeEventListener(audioJobChange, listener);
}

function saveAudioJob(key: string, job?: string) {
  try {
    if (window.sessionStorage.getItem(key) === (job ?? null)) return;
    if (job) window.sessionStorage.setItem(key, job);
    else window.sessionStorage.removeItem(key);
    window.dispatchEvent(new Event(audioJobChange));
  } catch {
    // Preparing the current lesson still works without browser storage.
  }
}

export default function LearningLibrary() {
  const router = useRouter();
  const [settings, setSettings] = usePersistentState(STORAGE_KEYS.settings, initialSettings);
  const [lessons, setLessons] = usePersistentState<LessonRecord[]>(LESSONS_STORAGE_KEY, initialLessons);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [savedPlaylist, setSavedPlaylist] = usePersistentState<unknown>(PLAYLIST_SESSION_KEY, null);
  const playlistSession = readPlaylistSession(savedPlaylist);
  const playlistEntry = playlistSession?.entries.find(entry => entry.index === playlistSession.selectedIndex);
  const [pasteSelection, setPasteSelection] = useState<{ videoId: string; playlist?: PlaylistSession }>();
  const [publisherChoiceId, setPublisherChoiceId] = useState("");
  const publisherPageChoices = findPublisherPageLessons(youtubeUrl);
  const selectedPublisher = publisherPageChoices.length === 1 ? publisherPageChoices[0]
    : publisherPageChoices.find(lesson => lesson.videoId === publisherChoiceId);
  const directVideo = parseYouTubeUrl(youtubeUrl) ?? (selectedPublisher ? parseYouTubeUrl(`https://youtu.be/${selectedPublisher.videoId}`) : null);
  const accompanyingPlaylist = parseYouTubeVideoPlaylistUrl(youtubeUrl);
  const [captionChoice, setCaptionChoice] = useState<CaptionChoice>();
  const captionChoiceRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (captionChoice) {
      captionChoiceRef.current?.focus({ preventScroll: true });
      captionChoiceRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [captionChoice]);
  const [failedPlaylist, setFailedPlaylist] = useState<PlaylistSession>();
  const [playlistId, setPlaylistId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [offerLocalVideo, setOfferLocalVideo] = useState(false);
  const [failedVideoId, setFailedVideoId] = useState<string | null>(null);
  const localVideoInput = useRef<HTMLInputElement>(null);
  const [audioSelection, setAudioSelection] = useState<{ videoId: string; playlist?: PlaylistSession }>();
  const [audioPermission, setAudioPermission] = useState(false);
  const audioFormRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (audioSelection) {
      audioFormRef.current?.focus({ preventScroll: true });
      audioFormRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [audioSelection]);
  const [readingSubtitles, setReadingSubtitles] = useState(false);
  const [preparingLesson, setPreparingLesson] = useState(false);
  const [preparationMessage, setPreparationMessage] = useState("");
  const pendingVideo = useSyncExternalStore(subscribeToAudioJobs, pendingVideoId, () => null);
  const preparingLessonRef = useRef(false);

  const visibleLessons = useMemo(() => {
    const search = query.trim().toLowerCase();
    return lessons.filter((lesson) => {
      const [sourceLanguage, targetLanguage] = lessonLanguagePair(lesson);
      return [lesson.title, lesson.source, sourceLanguage, targetLanguage]
        .some((value) => value.toLowerCase().includes(search));
    });
  }, [lessons, query]);

  function openLesson(lesson: LessonRecord, playlist?: PlaylistSession) {
    if (lesson.localPlaybackOnly) {
      const runtime = getLessonRuntime(lesson.id);
      if (runtime?.localVideo?.blob) {
        URL.revokeObjectURL(runtime.localVideo.objectUrl);
        cacheLessonRuntime(lesson.id, { ...runtime, localVideo: { ...runtime.localVideo, objectUrl: URL.createObjectURL(runtime.localVideo.blob) } });
      }
    }
    if (playlist) setSavedPlaylist({ ...playlist, openedLessonId: lesson.id });
    const lastOpenedAt = new Date().toISOString();
    setLessons((current) => current.map((item) => item.id === lesson.id ? { ...item, lastOpenedAt } : item));
    router.push(`/learn/${lesson.id}`);
  }

  function createLesson(sourceType: LessonRecord["sourceType"], title: string, source: string, sourceUrl?: string, captionSourceUrl?: string, language = settings.sourceLanguage, generatedFromAudio = false, localPlaybackOnly = false, publish = true): LessonRecord {
    const lesson = { id: publish ? `lesson-${Date.now()}` : `lesson-${createStableId("local")}`, title, source, sourceType, sourceUrl, captionSourceUrl, language, sourceLanguage: language, targetLanguage: settings.targetLanguage, generatedFromAudio, localPlaybackOnly, createdAt: new Date().toISOString() };
    if (publish) setLessons((current) => [lesson, ...current]);
    return lesson;
  }

  function importYouTube(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (preparingLessonRef.current) return;
    setCaptionChoice(undefined);
    setPasteSelection(undefined);
    setAudioSelection(undefined);
    setOfferLocalVideo(false);
    setFailedVideoId(null);
    const playlist = parseYouTubePlaylistUrl(youtubeUrl);
    setPlaylistId(playlist);
    if (playlist) {
      setError("");
      return;
    }
    if (publisherPageChoices.length > 1 && !selectedPublisher) {
      setError("Trang này có nhiều video. Chọn đúng video bạn muốn học.");
      return;
    }
    void prepareYouTubeLesson(selectedPublisher ? `https://youtu.be/${selectedPublisher.videoId}` : youtubeUrl);
  }

  async function prepareYouTubeLesson(url: string, playlist?: PlaylistSession) {
    if (preparingLessonRef.current) return;
    const parsed = parseYouTubeUrl(url);
    if (!parsed) {
      setError("Dán link video YouTube hoặc trang NASA có trong danh mục hỗ trợ.");
      return;
    }
    const publisher = findPublisherLesson(parsed.videoId);
    setCaptionChoice(undefined);
    setPasteSelection(undefined);
    setAudioSelection(undefined);
    if (playlist) setSavedPlaylist({ ...playlist, openedLessonId: undefined });
    setFailedPlaylist(playlist);
    preparingLessonRef.current = true;
    setOfferLocalVideo(false);
    setFailedVideoId(null);
    setError("");
    setPreparingLesson(true);
    setPreparationMessage("Đang tìm lời thoại của video…");
    try {
      const jobKey = `${audioJobPrefix}${parsed.videoId}`;
      const matches = readLessons().filter((lesson) => lesson.sourceType === "youtube" &&
        (lesson.targetLanguage ?? initialSettings.targetLanguage) === settings.targetLanguage &&
        lesson.sourceUrl && parseYouTubeUrl(lesson.sourceUrl)?.videoId === parsed.videoId);
      let alternate: LessonRecord | undefined;
      for (const lesson of matches) {
        const actualLanguage = lesson.sourceLanguage ?? lesson.language;
        if (!languages.some(value => value === actualLanguage)) continue;
        if (lesson.localPlaybackOnly && actualLanguage !== settings.sourceLanguage) continue;
        const runtime = getLessonRuntime(lesson.id) ?? await hydrateLessonRuntime(lesson.id).catch(() => undefined);
        if (lesson.localPlaybackOnly ? !!runtime?.localVideo?.blob : !!runtime?.cues?.length) {
          if (actualLanguage === settings.sourceLanguage) {
            saveAudioJob(jobKey);
            openLesson(lesson, playlist);
            return;
          }
          alternate ??= lesson;
        }
      }
      if (alternate) {
        setCaptionChoice({ videoId: parsed.videoId, playlist, requestedLanguage: settings.sourceLanguage,
          targetLanguage: settings.targetLanguage, actualLanguage: alternate.sourceLanguage ?? alternate.language, lesson: alternate });
        return;
      }
      const endpoint = `/api/video-lesson?id=${parsed.videoId}`;
      type Preparation = { cues?: SubtitleCue[]; code?: string; language?: string; job?: string; generatedFromAudio?: boolean };
      const checkAudioJob = (job: string) => fetch(`/api/video-lesson?job=${encodeURIComponent(job)}`, {
        method: "POST", signal: AbortSignal.timeout(10000),
      });
      const resumeJob = readAudioJob(jobKey);
      if (resumeJob) setPreparationMessage("Đang tiếp tục tạo phụ đề từ âm thanh…");
      let response = resumeJob
        ? await checkAudioJob(resumeJob)
        : await fetch(endpoint, { signal: AbortSignal.timeout(12000) });
      let result = await response.json() as Preparation;
      if (resumeJob && result.code === "audio_expired") {
        saveAudioJob(jobKey);
        response = await fetch(endpoint, { signal: AbortSignal.timeout(12000) });
        result = await response.json() as Preparation;
      }
      if (!publisher && response.status === 404 && result.code === "no_captions") {
        setPreparationMessage("Đang kiểm tra khả năng tạo phụ đề từ âm thanh…");
        const audioResponse = await fetch(endpoint, { method: "POST", signal: AbortSignal.timeout(115000) });
        const audio = await audioResponse.json() as Preparation;
        if (audio.code !== "audio_disabled") {
          response = audioResponse;
          result = audio;
        }
      }
      const until = audioPollDeadline();
      if (response.status === 202) setPreparationMessage("AI đang nghe video để tạo phụ đề. Bài học sẽ tự mở khi sẵn sàng.");
      while (response.status === 202 && result.job && audioPollHasTime(until)) {
        saveAudioJob(jobKey, result.job);
        await new Promise((resolve) => window.setTimeout(resolve, 3000));
        response = await checkAudioJob(result.job);
        result = await response.json() as Preparation;
      }
      if (response.status === 202) {
        setError(readAudioJob(jobKey)
          ? "AI vẫn đang xử lý âm thanh. Chọn Tiếp tục tạo bài để chờ thêm."
          : "AI vẫn đang xử lý âm thanh. Bạn có thể thử lại sau.");
        return;
      }
      const { cues, code, language, generatedFromAudio } = result ?? {};
      if (code === "audio_expired" || code === "audio_unavailable" || code === "audio_disabled") saveAudioJob(jobKey);
      if (!response.ok && code && Object.hasOwn(videoErrors, code)) {
        setError(videoErrors[code]);
        setOfferLocalVideo(true);
        setFailedVideoId(parsed.videoId);
        return;
      }
      if (!response.ok || !cues?.length) throw new Error("No transcript cues");
      setPreparationMessage("Đang tạo bài học từ lời thoại…");
      const actualLanguage = resolveCaptionLanguage(language);
      if (!actualLanguage) {
        saveAudioJob(jobKey);
        setError("Nguồn phụ đề không xác định được ngôn ngữ được hỗ trợ. Hãy chọn bản chép lời hoặc tệp phụ đề đúng ngôn ngữ.");
        setOfferLocalVideo(true);
        setFailedVideoId(parsed.videoId);
        return;
      }
      const choice = { videoId: parsed.videoId, playlist, requestedLanguage: settings.sourceLanguage,
        targetLanguage: settings.targetLanguage, actualLanguage, cues, generatedFromAudio };
      if (actualLanguage !== settings.sourceLanguage) {
        saveAudioJob(jobKey);
        setCaptionChoice(choice);
        return;
      }
      finishCaptionChoice(choice);
    } catch {
      setError("Chưa tải được phụ đề từ nguồn gốc. Hãy thử lại sau ít phút.");
      setOfferLocalVideo(true);
      setFailedVideoId(parsed.videoId);
    } finally {
      preparingLessonRef.current = false;
      setPreparingLesson(false);
    }
  }

  function finishCaptionChoice(choice: CaptionChoice) {
    setCaptionChoice(undefined);
    if (choice.requestedLanguage !== settings.sourceLanguage || choice.targetLanguage !== settings.targetLanguage) return;
    if (choice.lesson) {
      saveAudioJob(audioJobPrefix + choice.videoId);
      openLesson(choice.lesson, choice.playlist);
      return;
    }
    if (!choice.cues?.length) return;
    const publisher = findPublisherLesson(choice.videoId);
    const lesson = createLesson("youtube", publisher?.title ?? "Video YouTube", publisher?.publisher ?? "YouTube",
      `https://www.youtube.com/watch?v=${choice.videoId}`, publisher?.sourceUrl, choice.actualLanguage, choice.generatedFromAudio);
    const overview = buildLessonOverview(choice.cues, choice.actualLanguage);
    setLessons(current => current.map(item => item.id === lesson.id ? { ...item, overview } : item));
    registerLessonRuntime(lesson.id, { cues: choice.cues });
    saveAudioJob(audioJobPrefix + choice.videoId);
    openLesson(lesson, choice.playlist);
  }

  function openPaste(videoId: string, playlist?: PlaylistSession) {
    if (preparingLessonRef.current) return;
    setCaptionChoice(undefined);
    setAudioSelection(undefined);
    setPasteSelection({ videoId, playlist });
  }

  function importPastedTranscript(cues: SubtitleCue[]) {
    if (!pasteSelection || preparingLessonRef.current || !cues.length) return;
    const { videoId, playlist } = pasteSelection;
    const publisher = findPublisherLesson(videoId);
    const lesson = createLesson("youtube", publisher?.title ?? "Video YouTube", "YouTube · Bản chép lời do bạn dán",
      `https://www.youtube.com/watch?v=${videoId}`, undefined, settings.sourceLanguage);
    const overview = buildLessonOverview(cues, settings.sourceLanguage);
    setLessons(current => current.map(item => item.id === lesson.id ? { ...item, overview } : item));
    registerLessonRuntime(lesson.id, { cues });
    saveAudioJob(audioJobPrefix + videoId);
    setError("");
    setPasteSelection(undefined);
    setFailedVideoId(null);
    setOfferLocalVideo(false);
    openLesson(lesson, playlist);
  }

  function openLocalAudio(videoId: string, playlist?: PlaylistSession) {
    if (preparingLessonRef.current) return;
    setCaptionChoice(undefined);
    setPasteSelection(undefined);
    setAudioPermission(false);
    setAudioSelection({ videoId, playlist });
  }

  async function saveLocalMedia(lesson: LessonRecord, file: File, playlist?: PlaylistSession) {
    preparingLessonRef.current = true;
    setPreparingLesson(true);
    setPreparationMessage("Đang lưu tệp trên thiết bị…");
    setError("");
    try {
      await persistNewLocalLesson(lesson, file);
      setOfferLocalVideo(false);
      setFailedVideoId(null);
      if (lesson.sourceType === "youtube") {
        const video = lesson.sourceUrl ? parseYouTubeUrl(lesson.sourceUrl) : null;
        if (video) saveAudioJob(audioJobPrefix + video.videoId);
        setAudioSelection(undefined);
        setAudioPermission(false);
      }
      openLesson(lesson, playlist);
    } catch (failure) {
      console.warn("Local lesson import failed", failure instanceof Error ? failure.name : "UnknownError");
      setError("Không lưu được tệp trên thiết bị. Bài chưa được tạo; hãy chọn lại tệp và thử lại.");
    } finally {
      preparingLessonRef.current = false;
      setPreparingLesson(false);
      setPreparationMessage("");
    }
  }

  async function importLinkedAudio(file: File) {
    if (!audioSelection || !audioPermission || preparingLessonRef.current) return;
    const invalid = validateLocalVideoFile(file);
    if (invalid) { setError(invalid); return; }
    const { videoId, playlist } = audioSelection;
    const lesson = createLesson("youtube", findPublisherLesson(videoId)?.title ?? (file.name.replace(/\.[^.]+$/, "") || "Video YouTube"),
      "YouTube · Tệp trên thiết bị", `https://www.youtube.com/watch?v=${videoId}`, undefined, settings.sourceLanguage, false, true, false);
    await saveLocalMedia(lesson, file, playlist);
  }

  async function importLocalVideo(file: File) {
    if (preparingLessonRef.current) return;
    setCaptionChoice(undefined);
    const validationError = validateLocalVideoFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    const lesson = createLesson("local", file.name.replace(/\.[^.]+$/, "") || "Local video", "Local video",
      undefined, undefined, settings.sourceLanguage, false, false, false);
    await saveLocalMedia(lesson, file);
  }

  async function importSubtitles(file: File, videoId?: string) {
    if (preparingLessonRef.current) return;
    setCaptionChoice(undefined);
    preparingLessonRef.current = true;
    setError("");
    setReadingSubtitles(true);
    try {
      const imported = await readSubtitleImport(file, videoId);
      if (!imported.ok) {
        setError(imported.error);
        return;
      }
      const publisher = videoId ? findPublisherLesson(videoId) : undefined;
      const lesson = createLesson(imported.sourceType, publisher?.title ?? imported.title, imported.source,
        imported.sourceUrl, undefined, settings.sourceLanguage);
      const overview = buildLessonOverview(imported.cues, settings.sourceLanguage);
      setLessons((current) => current.map((item) => item.id === lesson.id ? { ...item, overview } : item));
      registerLessonRuntime(lesson.id, { cues: imported.cues });
      if (videoId) saveAudioJob(audioJobPrefix + videoId);
      setOfferLocalVideo(false);
      setFailedVideoId(null);
      openLesson(lesson, videoId && failedPlaylist?.entries.some(entry => entry.index === failedPlaylist.selectedIndex && entry.id === videoId) ? failedPlaylist : undefined);
    } finally {
      preparingLessonRef.current = false;
      setReadingSubtitles(false);
    }
  }

  return (
    <AppShell>
      <main className="learn-library-page">
        <header className="learn-library-hero">
          <div>
            <span className="page-eyebrow">LEARNING LIBRARY</span>
            <h1>What would you like to learn today?</h1>
            <p>Bring a video you love, choose your language, and open a focused lesson workspace.</p>
            <div className="learn-library-language"><Languages size={16} /><label htmlFor="library-language">Ngôn ngữ học</label><select id="library-language" disabled={preparingLesson || readingSubtitles} value={settings.sourceLanguage} onChange={(event) => { setCaptionChoice(undefined); setSettings((current) => ({ ...current, sourceLanguage: event.target.value, learningLanguage: event.target.value })); }}>{languages.map((language) => <option key={language}>{language}</option>)}</select></div>
            <div className="learn-library-language">
              <label htmlFor="library-target-language">Ngôn ngữ giải thích</label>
              <select id="library-target-language" disabled={preparingLesson || readingSubtitles} value={settings.targetLanguage} onChange={(event) => { setCaptionChoice(undefined); setSettings((current) => ({ ...current, targetLanguage: event.target.value })); }}>
                {languages.map((language) => <option key={language}>{language}</option>)}
              </select>
            </div>
            <p>Dịch phụ đề tự động hiện hỗ trợ tiếng Anh sang tiếng Việt.</p>
          </div>
          <CatMascot size="medium" mood="learn" />
        </header>
        <details className="mobile-install-help">
          <summary>Cài LinguaFlow lên màn hình chính</summary>
          <p>iPhone/iPad: mở trang trong Safari, chọn Chia sẻ → Thêm vào MH chính. Android: mở menu Chrome, chọn Cài đặt ứng dụng hoặc Thêm vào màn hình chính.</p>
          <p>Bài học cần kết nối để lấy video và phụ đề từ nguồn. Dữ liệu học được lưu trên thiết bị; trình duyệt và ứng dụng cài đặt có thể có vùng lưu trữ khác nhau.</p>
        </details>
        <section className="learn-import-grid" aria-label="Create a lesson">
          <form className="learn-import-card learn-import-youtube" onSubmit={importYouTube}>
            <div className="learn-import-icon"><Play size={20} /></div><div><span className="page-eyebrow">YOUTUBE</span><h2>Dán link video hoặc playlist để học</h2><p>LinguaFlow tìm phụ đề có sẵn rồi mở bài học. Bạn cũng có thể dán link trang NASA trong danh mục bên dưới.</p></div>
            <label className="learn-url-field"><Search size={16} /><input inputMode="url" autoCapitalize="none" spellCheck={false} value={youtubeUrl} onChange={(event) => { setCaptionChoice(undefined); setYoutubeUrl(event.target.value); setPublisherChoiceId(""); setPlaylistId(null); setFailedVideoId(null); setFailedPlaylist(undefined); setPasteSelection(undefined); setAudioSelection(undefined); setOfferLocalVideo(false); setError(""); }} disabled={preparingLesson || readingSubtitles} placeholder="https://www.youtube.com/watch?v=..." aria-label="YouTube video URL" /></label>
            {publisherPageChoices.length > 1 && (
              <div className="playlist-video-select">
                <label htmlFor="publisher-video-choice">Chọn video trên trang NASA</label>
                <select id="publisher-video-choice" value={publisherChoiceId} disabled={preparingLesson || readingSubtitles}
                  onChange={event => {
                    setPublisherChoiceId(event.target.value);
                    setCaptionChoice(undefined); setFailedVideoId(null); setFailedPlaylist(undefined);
                    setPasteSelection(undefined); setAudioSelection(undefined); setOfferLocalVideo(false); setError("");
                  }}>
                  <option value="">Chọn một video</option>
                  {publisherPageChoices.map(lesson => <option key={lesson.videoId} value={lesson.videoId}>{lesson.title}</option>)}
                </select>
              </div>
            )}
            {selectedPublisher && <p role="status">Nguồn NASA: {selectedPublisher.title}</p>}
            <button className="primary-button" type="submit" disabled={preparingLesson || readingSubtitles}><Play size={15} /> {preparingLesson ? "Đang chuẩn bị bài…" : "Bắt đầu học"}</button>
            {accompanyingPlaylist && !playlistId && <button className="secondary-button" type="button" disabled={preparingLesson || readingSubtitles} onClick={() => {
              setCaptionChoice(undefined); setFailedVideoId(null); setFailedPlaylist(undefined); setPasteSelection(undefined);
              setAudioSelection(undefined); setOfferLocalVideo(false); setError(""); setPlaylistId(accompanyingPlaylist);
            }}>Xem danh sách phát kèm theo</button>}
            {accompanyingPlaylist && playlistId === accompanyingPlaylist && <p role="status">Bấm Bắt đầu học để học riêng video trong link, ngay cả khi danh sách phát không tải được.</p>}
            {directVideo && !playlistId && <button className="secondary-button" type="button" disabled={preparingLesson || readingSubtitles} onClick={() => openPaste(directVideo.videoId)}>
              Dán bản chép lời thay vì tìm phụ đề
            </button>}
            {directVideo && !playlistId && <button className="secondary-button" type="button" disabled={preparingLesson || readingSubtitles} onClick={() => openLocalAudio(directVideo.videoId)}>Tạo phụ đề từ tệp âm thanh/video của bạn</button>}
            <details>
              <summary>Chọn một video để học ngay</summary>
              <ul>
                {publisherLessons.map((lesson) => (
                  <li key={lesson.videoId}>
                    <button className="text-button" type="button" disabled={preparingLesson || readingSubtitles} onClick={() => void prepareYouTubeLesson(`https://youtu.be/${lesson.videoId}`)}>{lesson.title}</button>
                  </li>
                ))}
              </ul>
            </details>
            {preparingLesson && <p role="status">{preparationMessage}</p>}
            {pendingVideo && !preparingLesson && !readingSubtitles && (
              <button className="secondary-button" type="button" onClick={() => void prepareYouTubeLesson(`https://youtu.be/${pendingVideo}`, playlistEntry?.id === pendingVideo ? playlistSession ?? undefined : undefined)}>
                Tiếp tục tạo bài
              </button>
            )}
          </form>
          <div className="learn-import-card">
            <div className="learn-import-icon cyan"><Upload size={20} /></div><div><h2>Học từ tệp trên máy</h2><p>Mở video rồi tạo phụ đề bằng AI ngay trong bài học. Bạn cũng có thể mở tệp phụ đề SRT hoặc VTT.</p></div>
            <div className="learn-file-actions">
              <label className="secondary-button focus-within:outline-2">
                <Upload size={15} aria-hidden="true" /> Chọn video / âm thanh
                <input ref={localVideoInput} type="file" className="sr-only" accept="video/*,audio/*,.mp4,.webm,.ogg,.mov,.m4v,.mp3,.wav,.m4a,.aac" disabled={preparingLesson || readingSubtitles} onChange={(event) => {
                  const input = event.currentTarget;
                  const file = input.files?.[0];
                  if (file) void importLocalVideo(file).finally(() => { input.value = ""; });
                }} />
              </label>
              <label className="secondary-button focus-within:outline-2">
                <FileText size={15} aria-hidden="true" /> SRT / VTT
                <input type="file" className="sr-only" accept=".srt,.vtt,text/vtt,application/x-subrip" disabled={preparingLesson || readingSubtitles} onChange={(event) => {
                  const input = event.currentTarget;
                  const file = input.files?.[0];
                  if (file) void importSubtitles(file).finally(() => { input.value = ""; });
                }} />
              </label>
            </div>
            {readingSubtitles && <p role="status">Đang đọc phụ đề…</p>}
            {preparingLesson && preparationMessage === "Đang lưu tệp trên thiết bị…" && <p role="status">{preparationMessage}</p>}
          </div>
        </section>
        {playlistId && <YouTubePlaylistPicker key={playlistId} playlistId={playlistId} preferredVideoId={playlistId === accompanyingPlaylist ? directVideo?.videoId : undefined} preparing={preparingLesson || readingSubtitles}
          onSelectionChange={() => { setCaptionChoice(undefined); setFailedVideoId(null); setFailedPlaylist(undefined); setPasteSelection(undefined); setAudioSelection(undefined); setOfferLocalVideo(false); setError(""); }}
          onSelect={(videoId, session) => void prepareYouTubeLesson(`https://www.youtube.com/watch?v=${videoId}`, session)} onPaste={openPaste} onLocalAudio={openLocalAudio} />}
        {!playlistId && playlistSession && playlistEntry && (
          <section className="content-card youtube-playlist-picker" aria-label="Danh sách học đã lưu">
            <h2>Tiếp tục danh sách học</h2>
            <p>Danh sách gần nhất · {playlistSession.entries.length}/{playlistSession.total} video có mã hợp lệ. Chỉ tạo từng bài khi bạn chọn; video thiếu phụ đề có thể chưa học được.</p>
            <div className="playlist-video-select">
              <label htmlFor="saved-playlist-video">Video tiếp theo muốn học</label>
              <select id="saved-playlist-video" value={playlistEntry.index} disabled={preparingLesson || readingSubtitles} onChange={event => {
                setSavedPlaylist(selectPlaylistEntry(playlistSession, Number(event.target.value)));
                setCaptionChoice(undefined); setFailedVideoId(null); setFailedPlaylist(undefined); setPasteSelection(undefined); setAudioSelection(undefined); setOfferLocalVideo(false); setError("");
              }}>
                {playlistSession.entries.map(entry => <option key={entry.index} value={entry.index}>Video {entry.index + 1}/{playlistSession.total} · {entry.id}</option>)}
              </select>
            </div>
            <button type="button" className="primary-button" disabled={preparingLesson || readingSubtitles}
              onClick={() => void prepareYouTubeLesson(`https://youtu.be/${playlistEntry.id}`, playlistSession)}>
              Mở bài video {playlistEntry.index + 1}/{playlistSession.total}
            </button>
            <button type="button" className="secondary-button" disabled={preparingLesson || readingSubtitles} onClick={() => openPaste(playlistEntry.id, playlistSession)}>Dán bản chép lời cho video đã chọn</button>
            <button type="button" className="secondary-button" disabled={preparingLesson || readingSubtitles} onClick={() => openLocalAudio(playlistEntry.id, playlistSession)}>Tạo phụ đề từ tệp của video đã chọn</button>
            <button type="button" className="secondary-button" disabled={preparingLesson || readingSubtitles} onClick={() => {
              setYoutubeUrl(`https://www.youtube.com/playlist?list=${playlistSession.playlistId}`);
              setPlaylistId(playlistSession.playlistId);
              setCaptionChoice(undefined); setFailedVideoId(null); setFailedPlaylist(undefined); setPasteSelection(undefined); setAudioSelection(undefined); setOfferLocalVideo(false); setError("");
            }}>Cập nhật danh sách từ YouTube</button>
          </section>
        )}
        {captionChoice && !preparingLesson && !readingSubtitles &&
          captionChoice.requestedLanguage === settings.sourceLanguage && captionChoice.targetLanguage === settings.targetLanguage && (
          <section ref={captionChoiceRef} tabIndex={-1} className="content-card" aria-labelledby="caption-language-choice">
            <h2 id="caption-language-choice">Ngôn ngữ phụ đề khác lựa chọn</h2>
            <p role="status">Bạn chọn {captionChoice.requestedLanguage}, nhưng {captionChoice.lesson ? "bài đã lưu" : "nguồn phụ đề"} của video {captionChoice.videoId} dùng {captionChoice.actualLanguage}. Không đổi ngôn ngữ học của bạn tự động.</p>
            <button className="primary-button" type="button" onClick={() => finishCaptionChoice(captionChoice)}>
              Mở bài {captionChoice.actualLanguage} → {captionChoice.targetLanguage}
            </button>
            <button className="secondary-button" type="button" onClick={() => {
              setFailedVideoId(captionChoice.videoId);
              setFailedPlaylist(captionChoice.playlist);
              setOfferLocalVideo(true);
              setCaptionChoice(undefined);
            }}>Chọn phụ đề khác hoặc tệp trên máy</button>
          </section>
        )}
        {error && <p className="form-message" role="alert">{error}</p>}
        {failedVideoId && !preparingLesson && (
          <section className="content-card" aria-labelledby="subtitle-fallback-title">
            <h2 id="subtitle-fallback-title">Học video này với tệp phụ đề</h2>
            <p>Chọn tệp SRT hoặc VTT đúng với <a href={`https://www.youtube.com/watch?v=${failedVideoId}`} target="_blank" rel="noreferrer">video YouTube {failedVideoId}</a> và có quyền sử dụng. Video và phụ đề sẽ mở cùng một bài học, không tải tệp lên máy chủ.</p>
            <p>Ngôn ngữ phụ đề: {settings.sourceLanguage}. Bạn có thể đổi ngôn ngữ học ở trên.</p>
            <label className="secondary-button focus-within:outline-2">
              <FileText size={15} aria-hidden="true" /> Gắn phụ đề cho video này
              <input aria-label="Gắn phụ đề cho video này" type="file" className="sr-only" accept=".srt,.vtt,text/vtt,application/x-subrip" disabled={readingSubtitles || preparingLesson} onChange={(event) => {
                const input = event.currentTarget;
                const file = input.files?.[0];
                if (file) void importSubtitles(file, failedVideoId).finally(() => { input.value = ""; });
              }} />
            </label>
            <button type="button" className="secondary-button" disabled={preparingLesson || readingSubtitles}
              onClick={() => openPaste(failedVideoId, failedPlaylist)}>Dán bản chép lời thay cho tệp</button>
            <button type="button" className="secondary-button" disabled={preparingLesson || readingSubtitles}
              onClick={() => openLocalAudio(failedVideoId, failedPlaylist)}>Tạo phụ đề từ tệp của video này</button>
          </section>
        )}
        {pasteSelection && <TranscriptPasteForm key={pasteSelection.videoId + ":" + (pasteSelection.playlist?.selectedIndex ?? "direct")}
          videoId={pasteSelection.videoId} sourceLanguage={settings.sourceLanguage} disabled={preparingLesson || readingSubtitles}
          onImport={importPastedTranscript} onCancel={() => setPasteSelection(undefined)} />}
        {audioSelection && <section ref={audioFormRef} tabIndex={-1} className="content-card" aria-label="Tạo phụ đề từ tệp cho video YouTube">
          <h2>Tạo phụ đề từ tệp của video đã chọn</h2>
          <p>Liên kết: <a href={`https://www.youtube.com/watch?v=${audioSelection.videoId}`} target="_blank" rel="noreferrer">{audioSelection.videoId}</a>. AI sẽ nghe tệp trên thiết bị của bạn, không tự tải âm thanh từ YouTube. Mốc giờ chỉ áp dụng cho tệp này, không đồng bộ với trình phát YouTube.</p>
          <label><input type="checkbox" checked={audioPermission} onChange={event => setAudioPermission(event.target.checked)} /> Tôi có quyền sử dụng tệp này và đây là nội dung tôi muốn học.</label>
          <div className="learn-file-actions">
            <label className="secondary-button focus-within:outline-2"><Upload size={15} aria-hidden="true" /> Chọn tệp cho video này
              <input aria-label="Chọn tệp cho video này" type="file" className="sr-only" accept="video/*,audio/*,.mp4,.webm,.ogg,.mov,.m4v,.mp3,.wav,.m4a,.aac" disabled={!audioPermission || preparingLesson || readingSubtitles} onChange={event => {
                const input = event.currentTarget; const file = input.files?.[0];
                if (file) void importLinkedAudio(file).finally(() => { input.value = ""; });
              }} />
            </label>
            <button type="button" className="secondary-button" onClick={() => { setAudioSelection(undefined); setAudioPermission(false); }}>Hủy chọn tệp</button>
          </div>
        </section>}
        {offerLocalVideo && !preparingLesson && failedVideoId && (
          <button className="secondary-button" type="button" disabled={preparingLesson || readingSubtitles} onClick={() => openLocalAudio(failedVideoId, failedPlaylist)}>
            Chọn video hoặc âm thanh trên máy để tạo phụ đề
          </button>
        )}
        <section className="learn-library-section" aria-labelledby="continue-learning-title">
          <div className="learn-library-section-heading"><div><span className="page-eyebrow">KEEP GOING</span><h2 id="continue-learning-title">Continue Learning</h2></div><BookOpen size={20} /></div>
          <div className="learn-lesson-grid">{visibleLessons.length ? visibleLessons.slice(0, 1).map((lesson) => <LessonCard key={lesson.id} lesson={lesson} onOpen={() => openLesson(lesson)} featured />) : <div className="learn-empty"><strong>No matching lessons</strong><span>Import a video to create your first lesson.</span></div>}</div>
        </section>
        <section className="learn-library-section" aria-labelledby="your-lessons-title">
          <div className="learn-library-section-heading"><div><span className="page-eyebrow">YOUR LIBRARY</span><h2 id="your-lessons-title">Your Lessons</h2></div><label className="learn-library-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo tên hoặc ngôn ngữ" aria-label="Tìm bài học" /></label></div>
          <div className="learn-lesson-grid">{visibleLessons.length ? visibleLessons.map((lesson) => <LessonCard key={lesson.id} lesson={lesson} onOpen={() => openLesson(lesson)} />) : <div className="learn-empty"><Plus size={20} /><strong>Your library is ready</strong><span>Import a video or subtitle file above.</span></div>}</div>
        </section>
      </main>
    </AppShell>
  );
}

function lessonLanguagePair(lesson: LessonRecord) {
  return [lesson.sourceLanguage ?? lesson.language, lesson.targetLanguage ?? initialSettings.targetLanguage] as const;
}

function LessonCard({ lesson, onOpen, featured = false }: { lesson: LessonRecord; onOpen: () => void; featured?: boolean }) {
  const [sourceLanguage, targetLanguage] = lessonLanguagePair(lesson);
  return <article className={`learn-lesson-card ${featured ? "featured" : ""}`}><div className={`learn-lesson-thumb ${lesson.sourceType}`}><Play size={22} fill="currentColor" /><span>{lesson.sourceType === "sample" ? "LF" : lesson.sourceType === "youtube" ? "YT" : "LOCAL"}</span></div><div className="learn-lesson-copy"><span className="page-eyebrow">{sourceLanguage} → {targetLanguage} · {lesson.source}</span><h3>{lesson.title}</h3><p>{lesson.lastOpenedAt ? "Ready to continue" : "New lesson"}</p></div><button className="secondary-button" onClick={onOpen}>Open lesson</button></article>;
}
