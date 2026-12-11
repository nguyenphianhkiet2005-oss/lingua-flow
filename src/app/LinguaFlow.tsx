"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { initialHistory, initialSavedSentences, initialSettings, initialVocabulary, languages, STORAGE_KEYS, type LearningSession, type SavedSentence, type VocabularyItem } from "./lib/demoData";
import usePersistentState from "./lib/usePersistentState";
import AiTutorPanel from "./components/AiTutorPanel";
import MediaImportPanel from "./components/MediaImportPanel";
import { getLessonRuntime, hydrateLessonRuntime, readLessons, type LessonRecord } from "./lib/lessons";
import type { SubtitleCue } from "@/lib/media/subtitles";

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
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [settings, setSettings] = usePersistentState(STORAGE_KEYS.settings, initialSettings);
  const [, setHistory] = usePersistentState<LearningSession[]>(STORAGE_KEYS.history, initialHistory);
  const [savedSentences, setSavedSentences] = usePersistentState<SavedSentence[]>(STORAGE_KEYS.savedSentences, initialSavedSentences);
  const [savedWords] = usePersistentState<VocabularyItem[]>(STORAGE_KEYS.vocabulary, initialVocabulary);
  const [selectedCue, setSelectedCue] = useState<SubtitleCue | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [lesson] = useState<LessonRecord | null>(() => lessonId ? readLessons().find((item) => item.id === lessonId) ?? null : null);
  const [lessonRuntime, setLessonRuntime] = useState(() => lessonId ? getLessonRuntime(lessonId) : undefined);
  const [loadedRuntimeId, setLoadedRuntimeId] = useState<string>();
  const hydrated = useSyncExternalStore(() => () => undefined, () => true, () => false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const sourceLanguage = lesson?.sourceLanguage ?? settings.sourceLanguage;
  const targetLanguage = lesson?.targetLanguage ?? settings.targetLanguage;
  const explanationLanguage = settings.explanationLanguage;
  const subtitleMode = {
    Bilingual: "Both", "Original only": "Original", "Translation only": "Translated",
  }[settings.subtitleMode as "Bilingual" | "Original only" | "Translation only"] ?? settings.subtitleMode;
  const isDemoLesson = !lessonId || lesson?.sourceType === "sample";
  const realCue = selectedCue ?? lessonRuntime?.cues?.[0] ?? null;
  const demoIndex = Math.max(0, demoCues.findIndex((cue) => progress >= cue.start && progress < cue.end));
  const selectedSentence = isDemoLesson ? demoCues[demoIndex].text : (realCue?.text ?? "");
  const selectedTranslation = isDemoLesson ? demoCues[demoIndex].translation : "Translation unavailable in local-only mode.";
  const sentenceSaved = selectedSentence ? savedSentences.some((item) => item.sourceText === selectedSentence && item.lessonId === lessonId) : false;
  const learnedVocabulary = savedWords.filter((item) => !item.isSample && item.language === sourceLanguage).map((item) => item.word.toLocaleLowerCase());

  useEffect(() => {
    if (!playing || !isDemoLesson) return;
    timer.current = setInterval(() => setProgress((value) => value >= 15 ? 0 : Math.min(15, value + 0.25 * settings.playbackSpeed)), 250);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [isDemoLesson, playing, settings.playbackSpeed]);

  useEffect(() => {
    if (!lessonId || isDemoLesson) return;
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

  function selectCue(cue: SubtitleCue) {
    setSelectedCue(cue);
  }

  function toggleSavedSentence() {
    if (!selectedSentence) return;
    if (sentenceSaved) {
      setSavedSentences((sentences) => sentences.filter((item) => !(item.sourceText === selectedSentence && item.lessonId === lessonId)));
      return;
    }
    setSavedSentences((sentences) => [{
      id: `sentence-${Date.now()}`,
      sourceText: selectedSentence,
      translation: selectedTranslation,
      source: lesson?.title ?? "The Power of Consistency",
      language: sourceLanguage,
      targetLanguage,
      savedAt: new Date().toISOString(),
      sourceCueId: realCue?.id,
      lessonId,
    }, ...sentences]);
  }

  return (
    <div className={`learn-workspace ${focusMode ? "focus-mode" : ""}`}>
      <header className="learn-workspace-header">
        <Link href="/learn" className="learn-back-link">← My Lessons</Link>
        <div className="learn-workspace-heading"><strong>{lesson?.title ?? "The Power of Consistency"}</strong><small>{lesson?.source ?? "LinguaFlow Demo"} · {sourceLanguage} → {targetLanguage}</small></div>
        <div className="learn-workspace-actions">
          {lesson?.sourceUrl && <details className="learn-source-menu"><summary>Source</summary><a href={lesson.sourceUrl} target="_blank" rel="noreferrer">Open on YouTube</a>{lesson.captionSourceUrl && <a href={lesson.captionSourceUrl} target="_blank" rel="noreferrer">Caption source</a>}</details>}
          <button type="button" className="focus-mode-button" onClick={() => setFocusMode((value) => !value)} aria-pressed={focusMode}>{focusMode ? "Exit focus mode" : "Focus mode"}</button>
        </div>
      </header>

      <div className="workspace">
        <section className="learning-column">
          {isDemoLesson ? <DemoPlayer progress={progress} playing={playing} onToggle={() => { if (!playing) recordLearningSession(); setPlaying((value) => !value); }} onSeek={setProgress} /> : <MediaImportPanel key={`${lessonId}-${lessonRuntime?.localVideo?.objectUrl ?? "pending"}`} realLesson lessonId={lessonId} sourceLanguage={sourceLanguage} targetLanguage={targetLanguage} subtitleMode={settings.subtitleMode} knownVocabulary={learnedVocabulary} onCueSelect={selectCue} onActiveCueChange={selectCue} onPlaybackStart={recordLearningSession} initialLocalVideo={lessonRuntime?.localVideo} initialYouTubeUrl={lesson?.sourceUrl} initialCues={lessonRuntime?.cues} initialTranslatedCues={lessonRuntime?.translatedCues} />}
          {isDemoLesson && <DemoTranscript activeIndex={demoIndex} onSelect={(index) => { setProgress(demoCues[index].start); setPlaying(false); }} />}
        </section>

        <aside className="insight-panel learn-learning-panel">
          {!focusMode && lesson?.overview?.excerpt && (
            <section className="content-card" aria-label="Tổng quan bài học">
              <h2>Tổng quan bài học</h2>
              {lesson.generatedFromAudio && <p>Phụ đề do AI nhận dạng từ âm thanh.</p>}
              {lesson.overview.keywords.length > 0 && <p>Từ khóa trong lời thoại: {lesson.overview.keywords.join(", ")}</p>}
              <p>Trích đoạn để bắt đầu học</p>
              <blockquote>{lesson.overview.excerpt}</blockquote>
            </section>
          )}
          <div className="language-row">
            <select aria-label="Original language" value={sourceLanguage} onChange={(event) => setSettings((current) => ({ ...current, sourceLanguage: event.target.value, learningLanguage: event.target.value }))}>{languages.map((language) => <option key={language}>{language}</option>)}</select>
            <select aria-label="Translation language" value={targetLanguage} onChange={(event) => setSettings((current) => ({ ...current, targetLanguage: event.target.value, explanationLanguage: event.target.value }))}>{languages.map((language) => <option key={language}>{language}</option>)}</select>
          </div>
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
          {selectedSentence ? <>
            <button type="button" className="secondary-button" onClick={toggleSavedSentence}>{sentenceSaved ? "Saved sentence" : "Save sentence"}</button>
            <AiTutorPanel key={`${lessonId ?? "demo"}-${realCue?.id ?? demoIndex}-${selectedSentence}`} lessonId={lessonId} sentenceId={realCue?.id ?? `demo-${demoIndex}`} sentence={selectedSentence} surroundingTranscript={lessonRuntime?.cues?.map((cue) => cue.text) ?? demoCues.map((cue) => cue.text)} targetLanguage={targetLanguage} sourceLanguage={sourceLanguage} explanationLanguage={explanationLanguage} sourceName={lesson?.title ?? "The Power of Consistency"} sourceCueId={realCue?.id} />
          </> : <div className="learn-selection-empty"><strong>Select a subtitle sentence to learn</strong><span>Import SRT or VTT subtitles to unlock sentence-driven learning tools.</span></div>}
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
