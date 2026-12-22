"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { hasVocabularyAnswer } from "./lib/savedVocabulary";
import { SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { initialHistory, initialSavedSentences, initialSettings, initialVocabulary, languages, STORAGE_KEYS, type LearningSession, type SavedSentence, type VocabularyItem } from "./lib/demoData";
import usePersistentState from "./lib/usePersistentState";
import { matchingSavedSentence, upsertSavedSentence } from "./lib/savedSentences";
import AiTutorPanel from "./components/AiTutorPanel";
import MediaImportPanel, { type LessonPlaybackControls } from "./components/MediaImportPanel";
import VideoStudyGuide from "./components/VideoStudyGuide";
import ListeningPracticePanel from "./components/ListeningPracticePanel";
import SpeakingPracticePanel from "./components/SpeakingPracticePanel";
import type { ClipAvailability, ClipPlayback } from "@/lib/media/listening-practice";
import { PLAYLIST_SESSION_KEY, adjacentPlaylistEntry, matchesPlaylistLesson, readPlaylistSession, selectPlaylistEntry } from "@/lib/media/playlist-session";
import { parseYouTubeUrl } from "@/lib/media/source";
import { getLessonRuntime, hydrateLessonRuntime, readLessons, type LessonRecord } from "./lib/lessons";
import { adjacentSubtitleContext, buildStudySentenceContext, type SubtitleCue } from "@/lib/media/subtitles";
import "./lesson-workspace.css";

type DemoCue = { time: string; start: number; end: number; text: string; translation: string };

const demoCues: DemoCue[] = [
  { time: "0:00", start: 0, end: 5, text: "Every great journey starts with a small step.", translation: "Mỗi hành trình tuyệt vời bắt đầu từ một bước nhỏ." },
  { time: "0:05", start: 5, end: 10, text: "Learning a language is not about perfection.", translation: "Học một ngôn ngữ không phải là chuyện hoàn hảo." },
  { time: "0:10", start: 10, end: 15, text: "It is about being curious every single day.", translation: "Đó là việc luôn tò mò mỗi ngày." },
];

function formatTime(seconds: number) {
  return `0:${String(Math.floor(seconds)).padStart(2, "0")}`;
}

export default function LinguaFlow({ lessonId }: { lessonId?: string }) {
  const router = useRouter();
  const [storedPlaylist, setStoredPlaylist] = usePersistentState<unknown>(PLAYLIST_SESSION_KEY, null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [settings, setSettings] = usePersistentState(STORAGE_KEYS.settings, initialSettings);
  const [, setHistory] = usePersistentState<LearningSession[]>(STORAGE_KEYS.history, initialHistory);
  const [savedSentences, setSavedSentences] = usePersistentState<SavedSentence[]>(STORAGE_KEYS.savedSentences, initialSavedSentences);
  const [savedWords] = usePersistentState<VocabularyItem[]>(STORAGE_KEYS.vocabulary, initialVocabulary);
  const [selectedCue, setSelectedCue] = useState<SubtitleCue | null>(null);
  const [sourceOverride, setSourceOverride] = useState<string>();
  const [targetOverride, setTargetOverride] = useState<string>();
  const [focusMode, setFocusMode] = useState(false);
  const [studyPane, setStudyPane] = useState<"sentence" | "overview" | "practice" | "listening" | "speaking">("sentence");
  const playbackControls = useRef<LessonPlaybackControls>(null);
  const [clipAvailability, setClipAvailability] = useState<ClipAvailability>("none");
  const [clipPlayback, setClipPlayback] = useState<ClipPlayback>({ status: "idle" });
  const listeningMode = !focusMode && studyPane === "listening";
  const speakingMode = !focusMode && studyPane === "speaking";
  const studyPanel = useRef<HTMLElement>(null);
  const [lesson] = useState<LessonRecord | null>(() => lessonId ? readLessons().find((item) => item.id === lessonId) ?? null : null);
  const [lessonRuntime, setLessonRuntime] = useState(() => lessonId ? getLessonRuntime(lessonId) : undefined);
  const [loadedRuntimeId, setLoadedRuntimeId] = useState<string>();
  const hydrated = useSyncExternalStore(() => () => undefined, () => true, () => false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const updateTranscript = useCallback((cues: SubtitleCue[]) => {
    setLessonRuntime((current) => current?.cues === cues ? current : { ...current, cues });
    setSelectedCue((current) => current && !cues.some((cue) => cue.id === current.id) ? null : current);
  }, []);
  const playlist = readPlaylistSession(storedPlaylist);
  const activePlaylist = playlist && matchesPlaylistLesson(playlist, lessonId, lesson?.sourceUrl ? parseYouTubeUrl(lesson.sourceUrl)?.videoId : undefined) ? playlist : null;
  const previousVideo = activePlaylist && adjacentPlaylistEntry(activePlaylist, -1);
  const nextVideo = activePlaylist && adjacentPlaylistEntry(activePlaylist, 1);
  const sourceLanguage = sourceOverride ?? lesson?.sourceLanguage ?? settings.sourceLanguage;
  const storedTarget = lesson?.targetLanguage ?? settings.targetLanguage;
  const targetLanguage = targetOverride ?? (storedTarget === sourceLanguage && settings.nativeLanguage !== sourceLanguage
    ? settings.nativeLanguage
    : storedTarget);
  const explanationLanguage = settings.explanationLanguage;
  const subtitleMode = {
    Bilingual: "Both", "Original only": "Original", "Translation only": "Translated",
  }[settings.subtitleMode as "Bilingual" | "Original only" | "Translation only"] ?? settings.subtitleMode;
  const isDemoLesson = !lessonId || lesson?.sourceType === "sample";
  const videoCues = lessonRuntime?.cues;
  const realCue = selectedCue ?? lessonRuntime?.cues?.[0] ?? null;
  const demoIndex = Math.max(0, demoCues.findIndex((cue) => progress >= cue.start && progress < cue.end));
  const selectedSentence = isDemoLesson ? demoCues[demoIndex].text : (realCue?.text ?? "");
  const sentenceContext = !isDemoLesson && realCue && videoCues && sourceLanguage === "English" && targetLanguage === "Vietnamese" ? buildStudySentenceContext(videoCues, realCue.id) : undefined;
  const selectedTranslation = isDemoLesson && sourceLanguage === "English" && targetLanguage === "Vietnamese" ? demoCues[demoIndex].translation : "";
  const nearbyTranscript = !isDemoLesson && realCue && videoCues ? adjacentSubtitleContext(videoCues,realCue.id) : [];
  const savedSentence = savedSentences.find((item) => matchingSavedSentence(item, { lessonId, sourceText: selectedSentence, language: sourceLanguage, targetLanguage, sourceCueId: realCue?.id }));
  const savedContextSentence = sentenceContext && savedSentences.find((item) => matchingSavedSentence(item, { lessonId, sourceText: sentenceContext.text, language: sourceLanguage, targetLanguage, sourceCueId: sentenceContext.cueIds[0] }, sentenceContext.cueIds));
  const sentenceSaved = !!savedSentence;
  const learnedVocabulary = savedWords.filter((item) => !item.isSample && hasVocabularyAnswer(item) && item.language === sourceLanguage).map((item) => item.word.toLocaleLowerCase());

  useEffect(() => {
    if (!playing || !isDemoLesson) return;
    timer.current = setInterval(() => setProgress((value) => value >= 15 ? 0 : Math.min(15, value + 0.25 * settings.playbackSpeed)), 250);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [isDemoLesson, playing, settings.playbackSpeed]);

  useEffect(() => {
    if (!lessonId || isDemoLesson) return;
    // A lesson opened from the library already has its live media URL.
    // Rehydrating it would replace that URL and remount the player.
    if (getLessonRuntime(lessonId)) return;
    let cancelled = false;
    void hydrateLessonRuntime(lessonId).then((runtime) => {
      if (!cancelled && runtime) setLessonRuntime(runtime);
    }).catch(() => undefined).finally(() => {
      if (!cancelled) setLoadedRuntimeId(lessonId);
    });
    return () => { cancelled = true; };
  }, [isDemoLesson, lessonId]);

  if (!hydrated) return <div className="learn-workspace learn-workspace-loading" aria-busy="true">Loading lesson…</div>;

  if (lessonId && !isDemoLesson && !lessonRuntime && loadedRuntimeId !== lessonId) {
    return <div className="learn-workspace learn-workspace-loading" aria-busy="true">Loading subtitles…</div>;
  }

  if (lessonId && !lesson && !lessonRuntime) {
    return (
      <section className="learn-workspace">
        <h1>Bài học chưa có trong trình duyệt này</h1>
        <p>Quay về thư viện rồi dán link YouTube hoặc chọn tệp để tạo bài học.</p>
        <Link href="/learn" className="primary-button">Về thư viện bài học</Link>
      </section>
    );
  }

  function recordLearningSession() {
    const sessionId = `session-${lessonId ?? "consistency"}-${new Date().toISOString().slice(0, 10)}`;
    setHistory((sessions) => [{
      id: sessionId,
      title: lesson?.title ?? "The Power of Consistency",
      source: lesson?.source ?? "LinguaFlow Demo",
      languagePair: `${sourceLanguage} → ${targetLanguage}`,
      watchedAt: "Just now",
      durationMinutes: 1,
      wordsLearned: 0,
      startedAt: new Date().toISOString(),
      endedAt: new Date(Date.now() + 60000).toISOString(),
    }, ...sessions.filter((session) => session.id !== sessionId)]);
  }

  function switchPane(pane: typeof studyPane) {
    if (pane !== studyPane) {
      playbackControls.current?.stopListeningCue();
      setClipPlayback({ status: "idle" });
      setStudyPane(pane);
    }
  }

  function selectCue(cue: SubtitleCue) {
    setSelectedCue(cue);
    switchPane("sentence");
  }

  function studyCurrentCue(cue: SubtitleCue) {
    selectCue(cue);
    if (window.matchMedia("(max-width: 1030px)").matches) {
      studyPanel.current?.focus({ preventScroll: true });
      studyPanel.current?.scrollIntoView({ block: "start" });
    }
  }

  function saveSentenceTranslation(sourceText: string, translation: string, translationOrigin?: SavedSentence["translationOrigin"]) {
    if (!sourceText || (sourceText !== selectedSentence && sourceText !== sentenceContext?.text)) return;
    const group = sourceText !== selectedSentence && sentenceContext?.text === sourceText ? sentenceContext.cueIds : undefined;
    setSavedSentences((sentences) => upsertSavedSentence(sentences, {
      id: `sentence-${crypto.randomUUID()}`,
      sourceText,
      translation: translation.trim(),
      translationOrigin,
      source: lesson?.title ?? "The Power of Consistency",
      language: sourceLanguage,
      targetLanguage,
      savedAt: new Date().toISOString(),
      sourceCueId: group && sentenceContext?.studyOnly ? realCue?.id : group?.[0] ?? realCue?.id,
      lessonId,
    }, group));
  }

  function toggleSavedSentence() {
    if (!selectedSentence) return;
    if (savedSentence) {
      setSavedSentences((sentences) => sentences.filter((item) => item.id !== savedSentence.id));
      return;
    }
    saveSentenceTranslation(selectedSentence, selectedTranslation, selectedTranslation ? "sample" : undefined);
  }

  return (
    <div className={`learn-workspace ${focusMode ? "focus-mode" : ""}`}>
      <header className="learn-workspace-header">
        <Link href="/learn" className="learn-back-link">← Bài học của tôi</Link>
        <div className="learn-workspace-heading"><h1>{lesson?.title ?? "The Power of Consistency"}</h1><small>{lesson?.source ?? "LinguaFlow Demo"} · {sourceLanguage} → {targetLanguage}</small></div>
        <div className="learn-workspace-actions">
          {lesson?.sourceUrl && <details className="learn-source-menu"><summary>Source</summary><a href={lesson.sourceUrl} target="_blank" rel="noreferrer">Open on YouTube</a>{lesson.captionSourceUrl && <a href={lesson.captionSourceUrl} target="_blank" rel="noreferrer">Caption source</a>}</details>}
          <button type="button" className="focus-mode-button" onClick={() => { if (listeningMode || speakingMode) switchPane("sentence"); setFocusMode((value) => !value); }} aria-pressed={focusMode}>{focusMode ? "Thoát tập trung" : "Chế độ tập trung"}</button>
        </div>
      </header>

      {activePlaylist && !focusMode && (
        <nav className="playlist-lesson-nav" aria-label="Điều hướng danh sách học">
          <span>Video {activePlaylist.selectedIndex + 1}/{activePlaylist.total} trong danh sách học</span>
          {previousVideo && <button type="button" className="secondary-button" onClick={() => { setStoredPlaylist(selectPlaylistEntry(activePlaylist, previousVideo.index)); router.push("/learn"); }}>← Video trước</button>}
          <Link className="secondary-button" href="/learn">Danh sách video</Link>
          {nextVideo && <button type="button" className="primary-button" onClick={() => { setStoredPlaylist(selectPlaylistEntry(activePlaylist, nextVideo.index)); router.push("/learn"); }}>Video tiếp theo →</button>}
        </nav>
      )}
      <div className="workspace">
        <section className="learning-column">
          {isDemoLesson ? <DemoPlayer progress={progress} playing={playing} onToggle={() => { if (!playing) recordLearningSession(); setPlaying((value) => !value); }} onSeek={setProgress} /> : <MediaImportPanel key={`${lessonId}-${lessonRuntime?.localVideo?.objectUrl ?? "pending"}`} realLesson lessonId={lessonId} sourceLanguage={sourceLanguage} targetLanguage={targetLanguage} subtitleMode={settings.subtitleMode} knownVocabulary={learnedVocabulary} onCueSelect={selectCue} onStudyCue={studyCurrentCue} onTranscriptChange={updateTranscript} playbackControls={playbackControls} listeningMode={listeningMode || speakingMode} onClipAvailability={setClipAvailability} onClipPlayback={setClipPlayback} onPlaybackStart={recordLearningSession} initialLocalVideo={lessonRuntime?.localVideo} initialYouTubeUrl={lesson?.localPlaybackOnly ? undefined : lesson?.sourceUrl} localPlaybackOnly={lesson?.localPlaybackOnly} initialCues={lessonRuntime?.cues} initialTranslatedCues={lessonRuntime?.translatedCues} initialJoinedTranslations={lessonRuntime?.joinedTranslations} savedSentences={savedSentences} />}
          {isDemoLesson && <DemoTranscript activeIndex={demoIndex} onSelect={(index) => { setProgress(demoCues[index].start); setPlaying(false); }} />}
        </section>

        <aside className="insight-panel learn-learning-panel" id="lesson-study-tools" ref={studyPanel} tabIndex={-1} aria-label="Công cụ học">
          {!focusMode && realCue && (
            <div className="study-pane-switch" role="group" aria-label="Chọn nội dung học">
              <button type="button" aria-pressed={studyPane === "sentence"} onClick={() => switchPane("sentence")}>Học câu</button>
              <button type="button" aria-pressed={studyPane === "overview"} onClick={() => switchPane("overview")}>Nội dung video</button>
              <button type="button" aria-pressed={studyPane === "practice"} onClick={() => switchPane("practice")}>Bài tập theo video</button>
              <button type="button" aria-pressed={studyPane === "listening"} onClick={() => switchPane("listening")}>Luyện nghe</button>
              <button type="button" aria-pressed={studyPane === "speaking"} onClick={() => switchPane("speaking")}>Luyện nói</button>
            </div>
          )}
          <div hidden={!focusMode && !!realCue && studyPane !== "sentence"}>
          {selectedSentence ?
            <AiTutorPanel key={`${lessonId ?? "demo"}-${realCue?.id ?? demoIndex}-${selectedSentence}-${sourceLanguage}-${targetLanguage}`} lessonId={lessonId} sentenceId={realCue?.id ?? `demo-${demoIndex}`} sentence={selectedSentence} sentenceContext={sentenceContext} nearbyTranscript={nearbyTranscript} surroundingTranscript={lessonRuntime?.cues?.map((cue) => cue.text) ?? demoCues.map((cue) => cue.text)} targetLanguage={targetLanguage} sourceLanguage={sourceLanguage} explanationLanguage={explanationLanguage} sourceName={lesson?.title ?? "The Power of Consistency"} sourceCueId={realCue?.id} sentenceSaved={sentenceSaved} savedSentence={savedSentence} savedContextSentence={savedContextSentence} onSaveTranslation={saveSentenceTranslation} onSaveSentence={toggleSavedSentence} />
            : <div className="learn-selection-empty"><strong>Chọn câu trong transcript</strong><span>Các công cụ dịch, ngữ pháp và luyện tập sẽ mở cho câu đó.</span></div>}
          </div>
          {!focusMode && videoCues ? (["overview", "practice"] as const).map((mode) => (
            <div key={mode} className="study-practice-pane" hidden={studyPane !== mode}>
              <VideoStudyGuide key={`${sourceLanguage}-${targetLanguage}`} mode={mode}
                cues={videoCues} language={sourceLanguage} targetLanguage={targetLanguage}
                fromAudio={lesson?.generatedFromAudio}
                onListen={lesson?.sourceUrl || lessonRuntime?.localVideo ? (cue) => playbackControls.current?.listenToCue(cue.id) : undefined} />
            </div>
          )) : null}
          {listeningMode && videoCues && <div className="study-practice-pane">
            <ListeningPracticePanel key={`${lessonId}-${sourceLanguage}-${videoCues.map(cue => cue.id).join("|")}`} cues={videoCues} lessonId={lessonId}
              sourceLanguage={sourceLanguage} explanationLanguage={explanationLanguage} selectedCueId={realCue?.id}
              availability={clipAvailability} playback={clipPlayback}
              onPlay={id => playbackControls.current?.playListeningCue(id)}
              onStop={() => { playbackControls.current?.stopListeningCue(); setClipPlayback({ status: "idle" }); }} />
          </div>}
          {speakingMode && videoCues && <div className="study-practice-pane">
            <SpeakingPracticePanel key={`${lessonId}-${sourceLanguage}-${videoCues.map(cue => cue.id).join("|")}`} cues={videoCues} lessonId={lessonId}
              sourceLanguage={sourceLanguage} explanationLanguage={explanationLanguage} selectedCueId={realCue?.id}
              availability={clipAvailability} playback={clipPlayback}
              onPlay={id => playbackControls.current?.playListeningCue(id)}
              onPauseOriginal={() => { playbackControls.current?.pauseForPractice(); setClipPlayback({ status: "idle" }); }} />
          </div>}
          <details className="study-settings">
            <summary><SlidersHorizontal size={16} aria-hidden="true" /> Ngôn ngữ và phụ đề</summary>
            <div className="study-settings-fields">
            <label>Ngôn ngữ gốc
              <select aria-label="Original language" value={sourceLanguage} onChange={(event) => setSourceOverride(event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select>
            </label>
            <label>Ngôn ngữ bản dịch
              <select aria-label="Translation language" value={targetLanguage} onChange={(event) => setTargetOverride(event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select>
            </label>
            {!isDemoLesson && (
            <label>
              Chế độ phụ đề
              <select value={subtitleMode} onChange={(event) => setSettings((current) => ({ ...current, subtitleMode: event.target.value as typeof current.subtitleMode }))}>
                <option value="Both">Song ngữ</option>
                <option value="Original">Bản gốc</option>
                <option value="Translated">Bản dịch</option>
                <option value="Off">Tắt phụ đề</option>
                <option value="Adaptive">Đánh dấu từ chưa học</option>
              </select>
            </label>
            )}
            </div>
          </details>
        </aside>
      </div>
    </div>
  );
}

function DemoPlayer({ progress, playing, onToggle, onSeek }: { progress: number; playing: boolean; onToggle: () => void; onSeek: (value: number) => void }) {
  const active = demoCues[Math.max(0, demoCues.findIndex((cue) => progress >= cue.start && progress < cue.end))];
  return <div className="video-card"><div className="video-stage demo-video-stage"><div className="scene-glow glow-one" /><div className="scene-glow glow-two" /><div className="scene-copy"><span>SAMPLE LESSON · DEMO VIDEO</span><strong>Small steps.<br />Extraordinary results.</strong></div><div className="subtitle-overlay"><p>{active.text}</p><p>{active.translation}</p></div></div><div className="player-controls"><button className="play-button" onClick={onToggle} aria-label={playing ? "Pause demo" : "Play demo"}>{playing ? "Ⅱ" : "▶"}</button><span className="time">{formatTime(progress)} / 0:15</span><input aria-label="Demo lesson progress" className="progress" type="range" min="0" max="15" step="0.25" value={progress} onChange={(event) => onSeek(Number(event.target.value))} /></div></div>;
}

function DemoTranscript({ activeIndex, onSelect }: { activeIndex: number; onSelect: (index: number) => void }) {
  return <section className="learn-transcript" aria-labelledby="learn-transcript-title"><div className="learn-transcript-heading"><div><span className="eyebrow">TRANSCRIPT</span><h2 id="learn-transcript-title">Follow the conversation</h2></div><span>{demoCues.length} sentences</span></div><div className="learn-transcript-list">{demoCues.map((cue, index) => <button type="button" className={activeIndex === index ? "learn-transcript-item active" : "learn-transcript-item"} key={cue.time} onClick={() => onSelect(index)}><span className="learn-transcript-time">{cue.time}</span><span><strong>{cue.text}</strong><small>{cue.translation}</small></span></button>)}</div></section>;
}
