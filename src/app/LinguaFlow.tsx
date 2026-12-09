"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { initialHistory, initialSavedSentences, initialSettings, initialVocabulary, languages, STORAGE_KEYS, type LearningSession, type SavedSentence, type VocabularyItem } from "./lib/demoData";
import usePersistentState from "./lib/usePersistentState";
import AiTutorPanel from "./components/AiTutorPanel";
import MediaImportPanel from "./components/MediaImportPanel";
import { getLessonRuntime, readLessons, type LessonRecord } from "./lib/lessons";

type Subtitle = {
  start: number;
  end: number;
  text: string;
  translation: string;
};

const subtitles: Subtitle[] = [
  { start: 0, end: 5, text: "Every great journey starts with a small step.", translation: "Mỗi hành trình tuyệt vời bắt đầu từ một bước nhỏ." },
  { start: 5, end: 10, text: "Learning a language is not about perfection.", translation: "Học một ngôn ngữ không phải là chuyện hoàn hảo." },
  { start: 10, end: 15, text: "It is about being curious every single day.", translation: "Đó là việc luôn tò mò mỗi ngày." },
];
const transcript = [
  { time: "0:00", start: 0, text: "Every great journey starts with a small step.", translation: "Mỗi hành trình tuyệt vời bắt đầu từ một bước nhỏ." },
  { time: "0:05", start: 5, text: "Learning a language is not about perfection.", translation: "Học một ngôn ngữ không phải là chuyện hoàn hảo." },
  { time: "0:10", start: 10, text: "It is about being curious every single day.", translation: "Đó là việc luôn tò mò mỗi ngày." },
];
const wordDetails: Record<string, Pick<VocabularyItem, "translation" | "pronunciation" | "partOfSpeech" | "meaning" | "example" | "exampleTranslation" | "difficulty"> & { grammarNote: string }> = {
  curious: {
    translation: "Tò mò, ham tìm hiểu",
    pronunciation: "/ˈkjʊəriəs/",
    partOfSpeech: "Adjective",
    meaning: "Eager to know or learn something; showing interest in discovering information.",
    example: "Stay curious every single day.",
    exampleTranslation: "Hãy luôn tò mò mỗi ngày.",
    difficulty: "Beginner",
    grammarNote: "Use “curious about + noun” or “curious to + verb” to say what someone wants to learn.",
  },
  "small step": {
    translation: "Bước đi nhỏ",
    pronunciation: "/smɔːl step/",
    partOfSpeech: "Noun phrase",
    meaning: "A small action that helps you move toward a larger goal.",
    example: "Every small step makes a difference.",
    exampleTranslation: "Mỗi bước đi nhỏ đều tạo nên khác biệt.",
    difficulty: "Beginner",
    grammarNote: "“Step” is a countable noun. It often appears with “take” or “make” when describing progress.",
  },
  perfection: {
    translation: "Sự hoàn hảo",
    pronunciation: "/pərˈfekʃn/",
    partOfSpeech: "Noun",
    meaning: "The state of being completely without faults or defects.",
    example: "Progress matters more than perfection.",
    exampleTranslation: "Tiến bộ quan trọng hơn sự hoàn hảo.",
    difficulty: "Intermediate",
    grammarNote: "“Perfection” is an uncountable noun. Use “the” when referring to a specific ideal of perfection.",
  },
};

function formatTime(seconds: number) {
  return `0:${String(Math.floor(seconds)).padStart(2, "0")}`;
}

export default function LinguaFlow({ lessonId }: { lessonId?: string }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [savedWords, setSavedWords] = usePersistentState(STORAGE_KEYS.vocabulary, initialVocabulary);
  const [, setHistory] = usePersistentState<LearningSession[]>(STORAGE_KEYS.history, initialHistory);
  const [settings, setSettings] = usePersistentState(STORAGE_KEYS.settings, initialSettings);
  const [savedSentences, setSavedSentences] = usePersistentState<SavedSentence[]>(STORAGE_KEYS.savedSentences, initialSavedSentences);
  const [selectedWord, setSelectedWord] = useState("curious");
  const [panelTab, setPanelTab] = useState<"tutor" | "dictionary" | "transcript">("tutor");
  const [subtitleMenu, setSubtitleMenu] = useState(false);
  const [importedSentence, setImportedSentence] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOpen, setAiOpen] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [lesson] = useState<LessonRecord | null>(() => lessonId ? readLessons().find((item) => item.id === lessonId) ?? null : null);
  const [lessonRuntime] = useState<ReturnType<typeof getLessonRuntime>>(() => lessonId ? getLessonRuntime(lessonId) : undefined);
  const sourceLanguage = settings.sourceLanguage;
  const targetLanguage = settings.explanationLanguage;
  const playbackSpeed = settings.playbackSpeed;
  const showOriginal = settings.subtitleMode !== "Translation only";
  const showTranslation = settings.subtitleMode !== "Original only";
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const videoStage = useRef<HTMLDivElement>(null);
  const activeSubtitle = Math.max(0, subtitles.findIndex((subtitle) => progress >= subtitle.start && progress < subtitle.end));
  const knownSampleWord = wordDetails[selectedWord.toLowerCase()];
  const selectedDetails = knownSampleWord ?? {
    translation: "Sample explanation unavailable",
    pronunciation: "Not available",
    partOfSpeech: "Word",
    meaning: "This prototype includes sample explanations for “curious”, “small step”, and “perfection”. A live AI dictionary is not connected.",
    example: selectedWord,
    exampleTranslation: "Sample lesson phrase",
    difficulty: "Beginner" as const,
    grammarNote: "AI grammar explanations are a future integration and are not active in this demo.",
  };
  const selectedSentence = importedSentence ?? transcript[activeSubtitle].text;
  const selectedTranslation = importedSentence ? "Translation unavailable in local-only mode." : transcript[activeSubtitle].translation;
  const sentenceSaved = savedSentences.some((item) => item.sourceText === selectedSentence);

  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => {
      setProgress((value) => {
        if (value >= 15) {
          setPlaying(false);
          return 0;
        }
        return Math.min(15, value + 0.25 * playbackSpeed);
      });
    }, 250);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [playing, playbackSpeed]);

  function toggleWord(word: string) {
    const normalizedWord = word.toLowerCase().trim();
    const existing = savedWords.find((item) => item.word.toLowerCase() === normalizedWord);
    if (existing) {
      setSavedWords((words) => words.filter((item) => item.id !== existing.id));
      return;
    }
    const details = wordDetails[normalizedWord];
    if (!details) return;
    const item: VocabularyItem = {
      id: `${normalizedWord.replace(/\s+/g, "-")}-${Date.now()}`,
      word,
      ...details,
      source: "The Power of Consistency",
      language: sourceLanguage,
      dateSaved: "Today",
    };
    setSavedWords((words) => [item, ...words]);
  }

  function recordLearningSession() {
    const session: LearningSession = {
      id: `session-${new Date().toISOString().slice(0, 10)}-consistency`,
      title: "The Power of Consistency",
      source: "LinguaFlow Demo",
      languagePair: `${sourceLanguage} → ${targetLanguage}`,
      watchedAt: "Just now",
      durationMinutes: 1,
      wordsLearned: 0,
      startedAt: new Date().toISOString(),
      endedAt: new Date(Date.now() + 60000).toISOString(),
    };
    setHistory((sessions) => [session, ...sessions.filter((item) => item.id !== session.id)]);
  }

  function toggleSavedSentence() {
    if (sentenceSaved) {
      setSavedSentences((sentences) => sentences.filter((item) => item.sourceText !== selectedSentence));
      return;
    }
    setSavedSentences((sentences) => [{
      id: "sentence-" + Date.now(),
      sourceText: selectedSentence,
      translation: selectedTranslation,
      source: importedSentence ? "Imported subtitle" : "The Power of Consistency",
      language: sourceLanguage,
      targetLanguage,
      savedAt: new Date().toISOString(),
    }, ...sentences]);
  }

  function selectTranscript(index: number) {
    const segment = transcript[index];
    setProgress(segment.start);
    setPlaying(false);
    setPanelTab("tutor");
  }

  function selectWord(word: string) {
    const normalized = word.toLowerCase().replace(/[.,!?"]/g, "").trim();
    if (!normalized || normalized.length < 3) return;
    setSelectedWord(normalized);
    setAiOpen(true);
    setPanelTab("dictionary");
    setAiLoading(true);
    window.setTimeout(() => setAiLoading(false), 350);
  }

  function pronounce(text: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }

  return (
    <div className={`app-shell ${focusMode ? "focus-mode" : ""}`}>
      <header className="topbar">
        <Link className="brand" href="/" aria-label="LinguaFlow home">
          <span className="brand-mark">
            <span className="brand-wave" />
          </span>
          <span>LinguaFlow</span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <Link className="active" href="/learn">Learn</Link>
          <Link href="/dashboard">Library</Link>
          <Link href="/vocabulary">Vocabulary</Link>
        </nav>
        <div className="header-actions">
          <Link className="icon-button" href="/vocabulary" aria-label="Search vocabulary">⌕</Link>
          <Link className="avatar" href="/settings" aria-label="Open profile settings">AN</Link>
        </div>
      </header>

      <div className="workspace">
        <section className="learning-column">
          <div className="learn-workspace-tools"><span><strong>{lesson?.title ?? "Daily Practice"}</strong><small>{lesson?.source ?? "Learn in context, one sentence at a time."}</small></span><div className="learn-workspace-actions"><Link className="learn-library-link" href="/learn">Learning library</Link><button type="button" className="focus-mode-button" onClick={() => setFocusMode((value) => !value)} aria-pressed={focusMode}>{focusMode ? "Exit focus mode" : "Focus mode"}</button></div></div>
          <div className="breadcrumb">
            <Link href="/dashboard">← Library</Link>
            <span>Motivation / Daily Practice</span>
          </div>

          <MediaImportPanel onCueSelect={(cue) => setImportedSentence(cue.text)} initialLocalVideo={lessonRuntime?.localVideo} initialYouTubeUrl={lesson?.sourceUrl} initialCues={lessonRuntime?.cues} />

          <div className="video-card">
            <div className="video-stage" ref={videoStage}>
              <div className="scene-glow glow-one" />
              <div className="scene-glow glow-two" />
              <div className="scene-copy">
                <span>SAMPLE LESSON · DEMO VIDEO</span>
                <strong>Small steps.<br />Extraordinary results.</strong>
              </div>
              <div className="subtitle-overlay">
                {showOriginal && <p>{subtitles[activeSubtitle].text.split(" ").map((word, index) => (
                  <button className="subtitle-word" key={`${word}-${index}`} onClick={() => selectWord(word)}>{word} </button>
                ))}</p>}
                {showTranslation && <p>{subtitles[activeSubtitle].translation}</p>}
              </div>
            </div>
            <div className="player-controls">
              <button className="play-button" onClick={() => { if (!playing) recordLearningSession(); setPlaying((value) => !value); }} aria-label={playing ? "Pause demo" : "Play demo"}>
                {playing ? "Ⅱ" : "▶"}
              </button>
              <span className="time">{formatTime(progress)} / 0:15</span>
              <input
                aria-label="Demo lesson progress"
                className="progress"
                type="range"
                min="0"
                max="15"
                step="0.25"
                value={progress}
                onChange={(event) => setProgress(Number(event.target.value))}
              />
              <select aria-label="Playback speed" className="speed-select" value={playbackSpeed} onChange={(event) => {
                const value = Number(event.target.value);
                setSettings((current) => ({...current, playbackSpeed: value}));
              }}>
                <option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option>
              </select>
              <button className="control-button" aria-label="Subtitle settings" onClick={() => setSubtitleMenu((value) => !value)}>⚙</button>
              <button className="control-button" aria-label="Fullscreen demo" onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else if (videoStage.current) void videoStage.current.requestFullscreen();
              }}>⛶</button>
              {subtitleMenu && (
                <div className="subtitle-menu">
                  <strong>Subtitles</strong>
                  <label><input type="checkbox" checked={showOriginal} onChange={(event) => setSettings((current) => ({...current, subtitleMode: event.target.checked ? (showTranslation ? "Both" : "Translation only") : "Translation only"}))} /> Original</label>
                  <label><input type="checkbox" checked={showTranslation} onChange={(event) => setSettings((current) => ({...current, subtitleMode: event.target.checked ? (showOriginal ? "Both" : "Original only") : "Original only"}))} /> Translation</label>
                </div>
              )}
            </div>
          </div>

          <section className="learn-transcript" aria-labelledby="learn-transcript-title">
            <div className="learn-transcript-heading"><div><span className="eyebrow">TRANSCRIPT</span><h2 id="learn-transcript-title">Follow the conversation</h2></div><span>{transcript.length} sentences</span></div>
            <div className="learn-transcript-list">
              {transcript.map((item, index) => (
                <button type="button" className={activeSubtitle === index ? "learn-transcript-item active" : "learn-transcript-item"} key={`main-${item.time}`} onClick={() => selectTranscript(index)}>
                  <span className="learn-transcript-time">{item.time}</span><span><strong>{item.text}</strong><small>{item.translation}</small></span>
                </button>
              ))}
            </div>
          </section>

          <article className="lesson-title">
            <div>
              <p>SAMPLE LESSON · 15 SEC</p>
              <h1>The power of consistency</h1>
            </div>
            <button className="save-button" onClick={recordLearningSession}>☆ Save lesson</button>
          </article>
        </section>

        <aside className="insight-panel" id="vocabulary">
          <div className="panel-tabs">
            <button className={panelTab === "tutor" ? "active" : ""} onClick={() => setPanelTab("tutor")}>AI Tutor</button>
            <button className={panelTab === "dictionary" ? "active" : ""} onClick={() => setPanelTab("dictionary")}>Dictionary</button>
            <button className={panelTab === "transcript" ? "active" : ""} onClick={() => setPanelTab("transcript")}>Transcript</button>
          </div>

          <div className="language-row">
            <select aria-label="Original language" value={sourceLanguage} onChange={(event) => {
            setSettings((current) => ({...current, sourceLanguage: event.target.value, learningLanguage: event.target.value}));
            }}>
              {languages.map((language) => <option key={language}>{language}</option>)}
            </select>
            <button className="swap-languages" aria-label="Swap subtitle languages" onClick={() => {
              setSettings((current) => ({...current, sourceLanguage: targetLanguage, explanationLanguage: sourceLanguage, learningLanguage: targetLanguage, nativeLanguage: sourceLanguage}));
            }}>↔</button>
            <select aria-label="Translation language" value={targetLanguage} onChange={(event) => {
              setSettings((current) => ({...current, explanationLanguage: event.target.value, nativeLanguage: event.target.value}));
            }}>
              {languages.map((language) => <option key={language}>{language}</option>)}
            </select>
          </div>
          <p className="demo-language-note">{importedSentence ? "The selected imported subtitle is now used by the learning tools." : "Sample captions are English → Vietnamese. AI tutor responses use the selected target language."}</p>
          <button type="button" className="secondary-button" onClick={toggleSavedSentence}>{sentenceSaved ? "Saved sentence" : "Save sentence"}</button>

          {panelTab === "tutor" ? (
            <AiTutorPanel key={targetLanguage + "-" + activeSubtitle + "-" + (importedSentence ?? "sample")} sentence={selectedSentence} targetLanguage={targetLanguage} sourceLanguage={sourceLanguage} />
          ) : panelTab === "transcript" ? (
            <div className="transcript-panel">
              {transcript.map((item, index) => (
                <button
                  className={activeSubtitle === index ? "transcript-item active" : "transcript-item"}
                  key={item.time}
                  onClick={() => selectTranscript(index)}
                >
                  <span>{item.time}</span>
                  <div><strong>{item.text}</strong><p>{item.translation}</p></div>
                </button>
              ))}
            </div>
          ) : aiOpen ? (
            <>
              <div className="word-card">
                <div className="word-heading">
                  <div>
                    <span className="eyebrow">SELECTED WORD</span>
                    <h2>{selectedWord}</h2>
                  </div>
                  <div className="word-heading-actions">
                    <button
                      className={savedWords.some((item) => item.word.toLowerCase() === selectedWord.toLowerCase()) ? "word-save saved" : "word-save"}
                      onClick={() => toggleWord(selectedWord)}
                      aria-label={knownSampleWord ? "Save vocabulary word" : "Sample explanation unavailable"}
                      title={knownSampleWord ? "Save vocabulary word" : "Only sample dictionary terms can be saved"}
                      disabled={!knownSampleWord}
                    >
                      {savedWords.some((item) => item.word.toLowerCase() === selectedWord.toLowerCase()) ? "★" : "☆"}
                    </button>
                    <button className="ai-close" onClick={() => setAiOpen(false)} aria-label="Close AI dictionary">×</button>
                  </div>
                </div>
                {aiLoading ? (
                  <div className="ai-loading"><i /><i /><i /><span>Generating explanation...</span></div>
                ) : (
                  <>
                    <div className="pronunciation">
                      <button aria-label={`Pronounce ${selectedWord}`} onClick={() => pronounce(selectedWord)}>▶</button>
                      <span>{selectedDetails.pronunciation}</span>
                      <span className="type">{selectedDetails.partOfSpeech}</span>
                    </div>
                    <div className="definition">
                      <span className="eyebrow">MEANING</span>
                      <p>{selectedDetails.meaning}</p>
                    </div>
                    <div className="example">
                      <span className="eyebrow">IN CONTEXT</span>
                      <p><em>&ldquo;{selectedDetails.example}&rdquo;</em></p>
                      <p className="translation">{selectedDetails.exampleTranslation}</p>
                    </div>
                    <div className="definition grammar-note">
                      <span className="eyebrow">GRAMMAR NOTE · SAMPLE</span>
                      <p>{selectedDetails.grammarNote}</p>
                    </div>
                  </>
                )}
              </div>
              <div className="related">
                <span className="eyebrow">RELATED WORDS</span>
                <div>
                  {["inquisitive", "eager", "interested"].map((word) => (
                    <button key={word} onClick={() => selectWord(word)}>
                      {word}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="ai-empty-state">
              <strong>AI Dictionary closed</strong>
              <button onClick={() => { setAiLoading(true); setAiOpen(true); setTimeout(() => setAiLoading(false), 700); }}>Open explanation</button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
