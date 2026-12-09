"use client";

import { useState } from "react";
import AppShell from "../components/AppShell";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { initialSavedSentences, initialVocabulary, STORAGE_KEYS, type ReviewEvent, type SavedSentence } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";

export default function ReviewPage() {
  const [words, setWords, ready] = usePersistentState(STORAGE_KEYS.vocabulary, initialVocabulary);
  const [, setReviewEvents] = usePersistentState<ReviewEvent[]>(STORAGE_KEYS.reviewEvents, []);
  const [sentences, setSentences] = usePersistentState<SavedSentence[]>(STORAGE_KEYS.savedSentences, initialSavedSentences);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [completed, setCompleted] = useState(0);
  const reviewWords = words.filter((word) => !word.learned);
  const card = reviewWords[index];

  function move(direction: number) {
    if (!reviewWords.length) return;
    setIndex((value) => (value + direction + reviewWords.length) % reviewWords.length);
    setFlipped(false);
  }

  function rateWord(rating: "known" | "difficult" | "good") {
    if (!card) return;
    if (rating === "known") {
      setWords((current) => current.map((word) => word.id === card.id ? { ...word, learned: true, difficult: false } : word));
    } else {
      setWords((current) => current.map((word) => word.id === card.id ? { ...word, difficult: rating === "difficult" } : word));
    }
    setCompleted((value) => value + 1);
    setReviewEvents((events) => [...events, {
      id: "review-" + card.id + "-" + Date.now(),
      vocabularyId: card.id,
      rating,
      reviewedAt: new Date().toISOString(),
    }]);
    setFlipped(false);
    if (rating === "known") setIndex(0);
    else setIndex((value) => (value + 1) % reviewWords.length);
  }

  return (
    <AppShell>
      <header className="page-header"><div><span className="page-eyebrow">DAILY REVIEW</span><h1>Flashcards</h1></div><span className="session-count">{ready ? `${Math.min(index + 1, reviewWords.length)} of ${reviewWords.length} · ${completed} reviewed` : "Loading cards…"}</span></header>
      {!ready ? <div className="review-empty">Loading your saved vocabulary…</div> : card ? (
        <section className="review-shell">
          <div className="review-progress"><i style={{width: `${((index + 1) / reviewWords.length) * 100}%`}} /></div>
          <button className={`flashcard ${flipped ? "flipped" : ""}`} onClick={() => setFlipped((value) => !value)} aria-label={flipped ? "Show vocabulary word" : "Reveal vocabulary meaning"}>
            <div className="flashcard-inner">
              <div className="flashcard-front"><small>{card.language.toUpperCase()} VOCABULARY</small><h2>{card.word}</h2><span>{card.pronunciation}</span><span>Tap to reveal meaning</span></div>
              <div className="flashcard-back"><small>MEANING</small><h2>{card.translation}</h2><p>{card.meaning}</p>{card.example && <em>{card.example}<br/>{card.exampleTranslation}</em>}</div>
            </div>
          </button>
          <div className="review-controls">
            <button onClick={() => move(-1)} aria-label="Previous card"><ChevronLeft size={18}/></button>
            {flipped ? <div className="rating-buttons">
              <button className="hard" onClick={() => rateWord("difficult")}>Hard</button>
              <button className="good" onClick={() => rateWord("good")}>Good</button>
              <button className="easy" onClick={() => rateWord("known")}>I know this</button>
            </div> : <button className="flip-button" onClick={() => setFlipped(true)}><RotateCcw size={16}/> Flip card</button>}
            <button onClick={() => move(1)} aria-label="Next card"><ChevronRight size={18}/></button>
          </div>
        </section>
      ) : (
        <div className="review-empty"><strong>You’re all caught up!</strong><span>Save more vocabulary or reset learned words to practice again.</span><a className="primary-button" href="/vocabulary">Go to vocabulary</a></div>
      )}
      <section className="content-card sentence-review" aria-label="Saved sentence review">
        <div className="card-heading"><div><span className="page-eyebrow">SENTENCE REVIEW</span><h2>Saved sentences</h2></div><span>{sentences.length} saved</span></div>
        {sentences.length ? sentences.map((sentence) => (
          <article className="saved-sentence-row" key={sentence.id}>
            <div><strong>{sentence.sourceText}</strong><small>{sentence.translation}</small><small>{sentence.reviewCount ? "Reviewed " + sentence.reviewCount + " time(s)" : "Not reviewed yet"}</small></div>
            <button className="secondary-button" type="button" onClick={() => setSentences((current) => current.map((item) => item.id === sentence.id ? { ...item, reviewedAt: new Date().toISOString(), reviewCount: (item.reviewCount ?? 0) + 1 } : item))}>Mark reviewed</button>
          </article>
        )) : <div className="empty-state"><span>Save a sentence from Learn to review it here.</span></div>}
      </section>
    </AppShell>
  );
}
