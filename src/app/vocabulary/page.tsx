"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import AppShell from "../components/AppShell";
import { Check, Plus, Search, Trash2, Volume2 } from "lucide-react";
import Link from "next/link";
import { initialSavedSentences, initialVocabulary, languages, STORAGE_KEYS, type SavedSentence, type VocabularyItem } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";
import { savedSentenceAnswer, savedSentenceModelWarning, savedSentenceOrigin } from "../lib/savedSentences";
import { vocabularyAnswer, vocabularyOrigin } from "../lib/savedVocabulary";
import { getReviewStatus } from "../../lib/learning/scheduling";

export default function VocabularyPage() {
  const [words, setWords, ready] = usePersistentState(STORAGE_KEYS.vocabulary, initialVocabulary);
  const [sentences, setSentences, sentencesReady] = usePersistentState<SavedSentence[]>(STORAGE_KEYS.savedSentences, initialSavedSentences);
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("All languages");
  const [difficulty, setDifficulty] = useState("All difficulty");
  const [sortMode, setSortMode] = useState<"recent" | "oldest" | "review-count" | "next-review">("recent");
  const [reviewStatus, setReviewStatus] = useState("All statuses");
  const [sentenceQuery, setSentenceQuery] = useState("");
  const [sentenceStatus, setSentenceStatus] = useState("All statuses");
  const [sentenceSort, setSentenceSort] = useState<"recent" | "oldest" | "next-review">("recent");
  const [now, setNow] = useState<Date | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState("");
  const filtered = useMemo(() => {
    const matches = words.filter((item) => {
      const matchesQuery = `${item.word} ${item.translation} ${item.meaning}`.toLowerCase().includes(query.toLowerCase());
      const matchesLanguage = language === "All languages" || item.language === language;
      const matchesDifficulty = difficulty === "All difficulty" || item.difficulty === difficulty;
      const matchesStatus = reviewStatus === "All statuses" || getReviewStatus(item.reviewState, now ?? new Date()) === reviewStatus.toLowerCase();
      return matchesQuery && matchesLanguage && matchesDifficulty && matchesStatus;
    });
    return [...matches].sort((a, b) => {
      if (sortMode === "review-count") return (b.reviewState?.reviewCount ?? 0) - (a.reviewState?.reviewCount ?? 0);
      if (sortMode === "next-review") return new Date(a.reviewState?.dueAt ?? 0).getTime() - new Date(b.reviewState?.dueAt ?? 0).getTime();
      const aDate = Date.parse(a.dateSaved), bDate = Date.parse(b.dateSaved);
      const order = Number.isFinite(aDate) && Number.isFinite(bDate) ? aDate - bDate : a.id.localeCompare(b.id);
      return sortMode === "oldest" ? order : -order;
    });
  }, [words, query, language, difficulty, reviewStatus, sortMode, now]);

  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const filteredSentences = useMemo(() => {
    const matches = sentences.filter((sentence) => {
      const matchesQuery = `${sentence.sourceText} ${sentence.translation} ${sentence.source}`.toLowerCase().includes(sentenceQuery.toLowerCase());
      const status = getReviewStatus(sentence.reviewState, now ?? new Date());
      return matchesQuery && (sentenceStatus === "All statuses" || status === sentenceStatus.toLowerCase());
    });
    return [...matches].sort((a, b) => {
      if (sentenceSort === "next-review") return new Date(a.reviewState?.dueAt ?? 0).getTime() - new Date(b.reviewState?.dueAt ?? 0).getTime();
      const order = a.savedAt.localeCompare(b.savedAt);
      return sentenceSort === "oldest" ? order : -order;
    });
  }, [sentences, sentenceQuery, sentenceStatus, sentenceSort, now]);

  function addWord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const word = String(data.get("word") ?? "").trim();
    const translation = String(data.get("translation") ?? "").trim();
    if (!word || !vocabularyAnswer({translation})) {
      setFormError("Enter both a word and its translation.");
      return;
    }
    const item: VocabularyItem = {
      id: `${word.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`,
      word,
      translation,
      translationOrigin: "learner",
      targetLanguage: String(data.get("targetLanguage") ?? "Vietnamese"),
      pronunciation: String(data.get("pronunciation") ?? "").trim() || "Not added",
      partOfSpeech: "Saved word",
      meaning: translation,
      example: "",
      exampleTranslation: "",
      source: "Added manually",
      language: String(data.get("language") ?? "English"),
      difficulty: "Beginner",
      dateSaved: "Today",
    };
    setWords((current) => [item, ...current]);
    setShowForm(false);
    setFormError("");
  }

  function pronounce(word: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(word));
  }

  return (
    <AppShell>
      <header className="page-header">
        <div><span className="page-eyebrow">PERSONAL NOTEBOOK</span><h1>Vocabulary</h1></div>
        <div className="page-actions">
          <Link className="secondary-button" href="/review">Review words</Link>
          <button className="primary-button" onClick={() => setShowForm((value) => !value)}><Plus size={16}/> Add word</button>
        </div>
      </header>
      {showForm && (
        <form className="add-word-form" onSubmit={addWord}>
          <label>Word<input name="word" required placeholder="e.g. serendipity"/></label>
          <label>Translation<input name="translation" required placeholder="Meaning in your language"/></label>
          <label>Pronunciation<input name="pronunciation" placeholder="Optional"/></label>
          <label>Language<select name="language" defaultValue="English">{languages.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Translation language<select name="targetLanguage" defaultValue="Vietnamese">{languages.map(item => <option key={item}>{item}</option>)}</select></label>
          <div className="form-message">{formError}</div>
          <button className="primary-button" type="submit">Save word</button>
        </form>
      )}
      <section className="vocab-toolbar">
        <label className="search-field"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search vocabulary" aria-label="Search vocabulary"/></label>
        <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Filter language"><option>All languages</option>{languages.map((item) => <option key={item}>{item}</option>)}</select>
        <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} aria-label="Filter difficulty"><option>All difficulty</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select>
        <select value={reviewStatus} onChange={(event) => setReviewStatus(event.target.value)} aria-label="Filter review status"><option>All statuses</option><option>New</option><option>Learning</option><option>Reviewing</option><option>Mastered</option><option>Due</option><option>Overdue</option><option>Upcoming</option></select>
        <select value={sortMode} onChange={(event) => setSortMode(event.target.value as typeof sortMode)} aria-label="Sort vocabulary"><option value="recent">Sort: Recent</option><option value="oldest">Sort: Oldest</option><option value="next-review">Sort: Next review</option><option value="review-count">Sort: Review count</option></select>
      </section>
      <section className="vocab-table" aria-label="Saved vocabulary">
        <div className="vocab-table-head"><span>WORD</span><span>TRANSLATION & EXAMPLE</span><span>DIFFICULTY</span><span>SOURCE</span><span>ACTIONS</span></div>
        {!ready ? <div className="empty-state"><strong>Loading vocabulary…</strong></div> : filtered.length ? filtered.map((item) => (
          <article className={item.learned ? "vocab-row learned" : "vocab-row"} key={item.id}>
            <div className="vocab-word"><button onClick={() => pronounce(item.word)} aria-label={`Pronounce ${item.word}`}><Volume2 size={14}/></button><div><strong>{item.word}</strong><small>{item.pronunciation}</small></div></div>
            <div className="vocab-answer"><strong>{vocabularyAnswer(item) || "Chưa có nghĩa để ôn tập"}</strong><small>{item.example || item.partOfSpeech}</small><small>{vocabularyOrigin(item)}{item.targetLanguage ? ` · ${item.language} → ${item.targetLanguage}` : " · Chưa ghi nhận ngôn ngữ đích"}</small>
              {!item.isSample && <details className="sentence-answer-editor"><summary className="secondary-button">Chỉnh nghĩa</summary>
                <form className="sentence-answer-form" onSubmit={event => {
                  event.preventDefault();
                  const answer = String(new FormData(event.currentTarget).get("meaning") ?? "").trim();
                  if (answer && answer.length <= 1000 && vocabularyAnswer({translation:answer})) {
                    setWords(current => current.map(word => word.id === item.id ? {...word, translation: answer, meaning: answer, translationOrigin: answer === vocabularyAnswer(word) ? word.translationOrigin : "learner"} : word));
                  }
                }}>
                  <label>Nghĩa của {item.word}<textarea name="meaning" defaultValue={vocabularyAnswer(item)} required maxLength={1000} rows={2}/></label>
                  <button className="secondary-button" type="submit">Lưu nghĩa</button>
                </form>
              </details>}
            </div>
            <div><span className={`level-pill ${item.difficulty.toLowerCase()}`}>{item.difficulty}</span></div>
            <div><strong>{item.source}</strong><small>{/^\d{4}-\d{2}-\d{2}T/.test(item.dateSaved) ? item.dateSaved.slice(0,10) : item.dateSaved}</small></div>
            <div className="row-actions">
              <button title={item.learned ? "Mark not learned" : "Mark learned"} aria-label={item.learned ? `Unmark ${item.word} as learned` : `Mark ${item.word} learned`} disabled={!vocabularyAnswer(item)} onClick={() => setWords((current) => current.map((word) => word.id === item.id ? {...word, learned: !word.learned} : word))}><Check size={16}/></button>
              <button title="Delete" aria-label={`Delete ${item.word}`} onClick={() => window.confirm(`Delete ${item.word}?`) && setWords((current) => current.filter((word) => word.id !== item.id))}><Trash2 size={16}/></button>
            </div>
          </article>
        )) : <div className="empty-state"><strong>No vocabulary found</strong><span>Try different filters or add a new word.</span></div>}
      </section>
      <section className="content-card saved-sentences" aria-label="Saved sentences">
        <div className="card-heading"><div><span className="page-eyebrow">SENTENCE NOTEBOOK</span><h2>Saved sentences</h2></div><span>{sentences.length} saved</span></div>
        <div className="sentence-toolbar"><label className="search-field"><Search size={16}/><input value={sentenceQuery} onChange={(event) => setSentenceQuery(event.target.value)} placeholder="Search saved sentences" aria-label="Search saved sentences" /></label><select value={sentenceStatus} onChange={(event) => setSentenceStatus(event.target.value)} aria-label="Filter sentence review status"><option>All statuses</option><option>New</option><option>Learning</option><option>Reviewing</option><option>Mastered</option><option>Due</option><option>Overdue</option><option>Upcoming</option></select><select value={sentenceSort} onChange={(event) => setSentenceSort(event.target.value as typeof sentenceSort)} aria-label="Sort saved sentences"><option value="recent">Recent</option><option value="oldest">Oldest</option><option value="next-review">Next review</option></select></div>
        {!sentencesReady ? <div className="empty-state">Loading saved sentences…</div> : filteredSentences.length ? filteredSentences.map((sentence) => (
          <article className="saved-sentence-row" key={sentence.id}>
            <div><strong>{sentence.sourceText}</strong><small>{savedSentenceAnswer(sentence) || "Chưa có bản dịch"}</small><small>{savedSentenceOrigin(sentence)}</small>{savedSentenceModelWarning(sentence) && <small role="status">{savedSentenceModelWarning(sentence)} Câu này tạm không đưa vào ôn tập.</small>}<small>{sentence.source} · {sentence.language} → {sentence.targetLanguage}</small></div>
            <details className="sentence-answer-editor"><summary className="secondary-button">Chỉnh bản dịch</summary>
              <form className="sentence-answer-form" onSubmit={(event) => {
                event.preventDefault();
                const answer = String(new FormData(event.currentTarget).get("answer") ?? "").trim();
                if (answer && answer.length <= 4000) setSentences((items) => items.map((item) => item.id === sentence.id ? { ...item, translation: answer, translationOrigin: answer === savedSentenceAnswer(item) ? item.translationOrigin : "learner" } : item));
              }}>
                <label>Bản dịch của câu {sentence.sourceText}<textarea name="answer" required maxLength={4000} defaultValue={savedSentenceAnswer(sentence)} rows={3} /></label>
                <button className="secondary-button" type="submit">Lưu chỉnh sửa</button>
              </form>
            </details>
            <button className="row-action-button" aria-label={"Delete saved sentence " + sentence.sourceText} onClick={() => window.confirm("Delete this saved sentence?") && setSentences((current) => current.filter((item) => item.id !== sentence.id))}><Trash2 size={16}/></button>
          </article>
        )) : <div className="empty-state"><strong>No saved sentences</strong><span>Select a subtitle in Learn and save it for later review.</span></div>}
      </section>
    </AppShell>
  );
}
