"use client";

import { useMemo, useState, type FormEvent } from "react";
import AppShell from "../components/AppShell";
import { Check, Plus, Search, SlidersHorizontal, Trash2, Volume2 } from "lucide-react";
import Link from "next/link";
import { initialSavedSentences, initialVocabulary, languages, STORAGE_KEYS, type SavedSentence, type VocabularyItem } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";

export default function VocabularyPage() {
  const [words, setWords, ready] = usePersistentState(STORAGE_KEYS.vocabulary, initialVocabulary);
  const [sentences, setSentences, sentencesReady] = usePersistentState<SavedSentence[]>(STORAGE_KEYS.savedSentences, initialSavedSentences);
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("All languages");
  const [difficulty, setDifficulty] = useState("All difficulty");
  const [sortNewest, setSortNewest] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState("");
  const filtered = useMemo(() => {
    const matches = words.filter((item) => {
      const matchesQuery = `${item.word} ${item.translation} ${item.meaning}`.toLowerCase().includes(query.toLowerCase());
      const matchesLanguage = language === "All languages" || item.language === language;
      const matchesDifficulty = difficulty === "All difficulty" || item.difficulty === difficulty;
      return matchesQuery && matchesLanguage && matchesDifficulty;
    });
    return sortNewest ? matches : [...matches].reverse();
  }, [words, query, language, difficulty, sortNewest]);

  function addWord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const word = String(data.get("word") ?? "").trim();
    const translation = String(data.get("translation") ?? "").trim();
    if (!word || !translation) {
      setFormError("Enter both a word and its translation.");
      return;
    }
    const item: VocabularyItem = {
      id: `${word.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`,
      word,
      translation,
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
          <div className="form-message">{formError}</div>
          <button className="primary-button" type="submit">Save word</button>
        </form>
      )}
      <section className="vocab-toolbar">
        <label className="search-field"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search vocabulary" aria-label="Search vocabulary"/></label>
        <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Filter language"><option>All languages</option>{languages.map((item) => <option key={item}>{item}</option>)}</select>
        <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} aria-label="Filter difficulty"><option>All difficulty</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select>
        <button className="filter-button" onClick={() => setSortNewest((value) => !value)}><SlidersHorizontal size={16}/> Sort: {sortNewest ? "Recent" : "Oldest"}</button>
      </section>
      <section className="vocab-table" aria-label="Saved vocabulary">
        <div className="vocab-table-head"><span>WORD</span><span>TRANSLATION & EXAMPLE</span><span>DIFFICULTY</span><span>SOURCE</span><span>ACTIONS</span></div>
        {!ready ? <div className="empty-state"><strong>Loading vocabulary…</strong></div> : filtered.length ? filtered.map((item) => (
          <article className={item.learned ? "vocab-row learned" : "vocab-row"} key={item.id}>
            <div className="vocab-word"><button onClick={() => pronounce(item.word)} aria-label={`Pronounce ${item.word}`}><Volume2 size={14}/></button><div><strong>{item.word}</strong><small>{item.pronunciation}</small></div></div>
            <div><strong>{item.translation}</strong><small>{item.example || item.partOfSpeech}</small></div>
            <div><span className={`level-pill ${item.difficulty.toLowerCase()}`}>{item.difficulty}</span></div>
            <div><strong>{item.source}</strong><small>{item.dateSaved}</small></div>
            <div className="row-actions">
              <button title={item.learned ? "Mark not learned" : "Mark learned"} aria-label={item.learned ? `Unmark ${item.word} as learned` : `Mark ${item.word} learned`} onClick={() => setWords((current) => current.map((word) => word.id === item.id ? {...word, learned: !word.learned} : word))}><Check size={16}/></button>
              <button title="Delete" aria-label={`Delete ${item.word}`} onClick={() => setWords((current) => current.filter((word) => word.id !== item.id))}><Trash2 size={16}/></button>
            </div>
          </article>
        )) : <div className="empty-state"><strong>No vocabulary found</strong><span>Try different filters or add a new word.</span></div>}
      </section>
      <section className="content-card saved-sentences" aria-label="Saved sentences">
        <div className="card-heading"><div><span className="page-eyebrow">SENTENCE NOTEBOOK</span><h2>Saved sentences</h2></div><span>{sentences.length} saved</span></div>
        {!sentencesReady ? <div className="empty-state">Loading saved sentences…</div> : sentences.length ? sentences.map((sentence) => (
          <article className="saved-sentence-row" key={sentence.id}>
            <div><strong>{sentence.sourceText}</strong><small>{sentence.translation}</small><small>{sentence.source} · {sentence.language} → {sentence.targetLanguage}</small></div>
            <button className="row-action-button" aria-label={"Delete saved sentence " + sentence.sourceText} onClick={() => setSentences((current) => current.filter((item) => item.id !== sentence.id))}><Trash2 size={16}/></button>
          </article>
        )) : <div className="empty-state"><strong>No saved sentences</strong><span>Select a subtitle in Learn and save it for later review.</span></div>}
      </section>
    </AppShell>
  );
}
