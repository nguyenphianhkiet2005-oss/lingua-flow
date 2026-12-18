"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AppShell from "../components/AppShell";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { initialSavedSentences, initialVocabulary, STORAGE_KEYS, type ReviewEvent, type SavedSentence, type VocabularyItem } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";
import { hasSavedSentenceAnswer, savedSentenceModelWarning, savedSentenceOrigin } from "../lib/savedSentences";
import { hasVocabularyAnswer, vocabularyOrigin } from "../lib/savedVocabulary";
import { getDueItems, getReviewStatus, getUpcomingItems, recordReview, type ReviewRating, type ReviewableItem } from "@/lib/learning/scheduling";
import CatMascot from "../components/CatMascot";

type QueueItem = ReviewableItem & {
  itemType: "vocabulary" | "sentence";
  vocabulary?: VocabularyItem;
  sentence?: SavedSentence;
};

const ratings: { value: ReviewRating; label: string }[] = [
  { value: "again", label: "Again" },
  { value: "hard", label: "Hard" },
  { value: "good", label: "Good" },
  { value: "easy", label: "Easy" },
];

export default function ReviewPage() {
  const [words, setWords, wordsReady] = usePersistentState(STORAGE_KEYS.vocabulary, initialVocabulary);
  const [sentences, setSentences, sentencesReady] = usePersistentState<SavedSentence[]>(STORAGE_KEYS.savedSentences, initialSavedSentences);
  const [, setReviewEvents] = usePersistentState<ReviewEvent[]>(STORAGE_KEYS.reviewEvents, []);
  const [now, setNow] = useState<Date | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [completed, setCompleted] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const allItems = useMemo<QueueItem[]>(() => [
    ...words.filter((word) => !word.isSample && hasVocabularyAnswer(word)).map((vocabulary) => ({
      id: vocabulary.id,
      itemType: "vocabulary" as const,
      vocabulary,
      reviewState: vocabulary.reviewState,
    })),
    ...sentences.filter(sentence => hasSavedSentenceAnswer(sentence) && !savedSentenceModelWarning(sentence)).map((sentence) => ({
      id: sentence.id,
      itemType: "sentence" as const,
      sentence,
      reviewState: sentence.reviewState,
    })),
  ], [sentences, words]);

  const dueItems = useMemo(() => now ? getDueItems(allItems, now) : [], [allItems, now]);
  const upcomingItems = useMemo(() => now ? getUpcomingItems(allItems, now) : [], [allItems, now]);
  const overdueCount = useMemo(() => now ? allItems.filter((item) => getReviewStatus(item.reviewState, now) === "overdue").length : 0, [allItems, now]);
  const newCount = useMemo(() => now ? allItems.filter((item) => getReviewStatus(item.reviewState, now) === "new").length : 0, [allItems, now]);
  const current = dueItems[index];
  const ready = wordsReady && sentencesReady && now !== null;

  function move(direction: number) {
    if (!dueItems.length) return;
    setIndex((value) => (value + direction + dueItems.length) % dueItems.length);
    setFlipped(false);
  }

  function rateCurrent(rating: ReviewRating) {
    if (!current || !now) return;
    const reviewedAt = new Date();
    const nextState = recordReview(current.reviewState, rating, reviewedAt);
    if (current.itemType === "vocabulary" && current.vocabulary) {
      setWords((items) => items.map((item) => item.id === current.id ? {
        ...item,
        learned: rating === "good" || rating === "easy",
        difficult: rating === "again" || rating === "hard",
        reviewState: nextState,
      } : item));
    } else {
      setSentences((items) => items.map((item) => item.id === current.id ? { ...item, reviewState: nextState } : item));
    }
    setReviewEvents((events) => [...events, {
      id: "review-" + current.itemType + "-" + current.id + "-" + Date.now(),
      itemId: current.id,
      itemType: current.itemType,
      vocabularyId: current.itemType === "vocabulary" ? current.id : undefined,
      rating,
      reviewedAt: reviewedAt.toISOString(),
    }]);
    setCompleted((value) => value + 1);
    setFlipped(false);
    setIndex(0);
  }

  return (
    <AppShell>
      <header className="page-header">
        <div><span className="page-eyebrow">DAILY REVIEW</span><h1>Review queue</h1></div>
        <span className="session-count">{ready ? dueItems.length + " due · " + completed + " reviewed this session" : "Loading review queue…"}</span>
      </header>
      <section className="stats-grid" aria-label="Review summary">
        <article className="stat-card"><div><span>Due today</span><strong>{ready ? dueItems.length : "—"}</strong><small>New, due, and overdue</small></div></article>
        <article className="stat-card"><div><span>Overdue</span><strong>{ready ? overdueCount : "—"}</strong><small>Need attention first</small></div></article>
        <article className="stat-card"><div><span>New</span><strong>{ready ? newCount : "—"}</strong><small>Never reviewed</small></div></article>
        <article className="stat-card"><div><span>Upcoming</span><strong>{ready ? upcomingItems.length : "—"}</strong><small>Scheduled later</small></div></article>
      </section>
      {ready && sentences.some((sentence) => !hasSavedSentenceAnswer(sentence)) && <p className="settings-help">Câu chưa có bản dịch không được đưa vào ôn tập. <Link href="/vocabulary">Bổ sung bản dịch trong sổ tay</Link>.</p>}
      {ready && words.some(word => !word.isSample && !hasVocabularyAnswer(word)) && <p className="settings-help">Từ chưa có nghĩa không được đưa vào ôn tập. <Link href="/vocabulary">Bổ sung nghĩa trong sổ tay</Link>.</p>}
      {ready && sentences.some(sentence => savedSentenceModelWarning(sentence)) && <p className="settings-help">Câu có bản dịch mô hình cần kiểm tra thuật ngữ tạm không đưa vào ôn tập. <Link href="/vocabulary">Chỉnh bản dịch trong sổ tay</Link>.</p>}
      {!ready ? <div className="review-empty">Loading your review data…</div> : current ? (
        <section className="review-shell">
          <div className="review-progress"><i style={{ width: ((index + 1) / dueItems.length * 100) + "%" }} /></div>
          <button className={"flashcard " + (flipped ? "flipped" : "")} onClick={() => setFlipped((value) => !value)} aria-label={flipped ? "Show question" : "Reveal answer"}>
            <div className="flashcard-inner">
              {!flipped ? (
                <div className="flashcard-front">
                  <small>{current.itemType === "vocabulary" ? "VOCABULARY" : "SAVED SENTENCE"}</small>
                  <h2>{current.itemType === "vocabulary" ? current.vocabulary?.word : current.sentence?.sourceText}</h2>
                  <span>{current.itemType === "vocabulary" ? current.vocabulary?.pronunciation : current.sentence?.source}</span>
                  {current.vocabulary?.example && <span className="flashcard-context">{current.vocabulary.example}</span>}
                  <span>Tap to reveal answer</span>
                </div>
              ) : (
                <div className="flashcard-back">
                  <small>ANSWER</small>
                  <h2>{current.itemType === "vocabulary" ? current.vocabulary?.translation : current.sentence?.translation}</h2>
                  <p>{current.itemType === "vocabulary" ? current.vocabulary ? vocabularyOrigin(current.vocabulary) : "" : current.sentence ? savedSentenceOrigin(current.sentence) : ""}</p>
                  {current.itemType === "vocabulary" && current.vocabulary?.example && <em>{current.vocabulary.example}<br />{current.vocabulary.exampleTranslation}</em>}
                </div>
              )}
            </div>
          </button>
          <div className="review-controls">
            <button onClick={() => move(-1)} aria-label="Previous review item"><ChevronLeft size={18} /></button>
            {flipped ? (
              <div className="rating-buttons">
                {ratings.map((rating) => <button key={rating.value} className={rating.value} onClick={() => rateCurrent(rating.value)}>{rating.label}</button>)}
              </div>
            ) : <button className="flip-button" onClick={() => setFlipped(true)}><RotateCcw size={16} /> Reveal answer</button>}
            <button onClick={() => move(1)} aria-label="Next review item"><ChevronRight size={18} /></button>
          </div>
          <p className="settings-help">After rating, this item is scheduled again using a deterministic interval. “Again” returns in about 10 minutes; Good and Easy move it further out.</p>
        </section>
      ) : (
        <div className="review-empty"><CatMascot size="medium" mood="celebrate" /><strong>You’re all caught up!</strong><span>No vocabulary or saved sentences are due right now.</span><Link className="primary-button" href="/learn">Learn a sentence</Link></div>
      )}
    </AppShell>
  );
}
