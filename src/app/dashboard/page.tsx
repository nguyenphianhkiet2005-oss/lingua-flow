"use client";

import AppShell from "../components/AppShell";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Award, Clock3, Flame, Play, TrendingUp, Trophy, Volume2 } from "lucide-react";
import { initialDailyGoal, initialHistory, initialSavedSentences, initialVocabulary, STORAGE_KEYS, type DailyGoalSettings, type ReviewEvent } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";
import { hasVocabularyAnswer } from "../lib/savedVocabulary";
import { hasSavedSentenceAnswer } from "../lib/savedSentences";
import { getRecentActivityMinutes } from "../lib/progress";
import { calculateRecallRate, calculateReviewStreak, countReviewStatuses, getReviewsOnDay } from "../../lib/learning/metrics";
import { calculateXp, getAchievements } from "../../lib/learning/gamification";

const videos = [
  { title: "The Power of Consistency", source: "TED-Ed", language: "English → Vietnamese", progress: 68, minutes: "12 min", color: "green" },
  { title: "How Great Leaders Inspire Action", source: "TED", language: "English → Vietnamese", progress: 42, minutes: "18 min", color: "blue" },
  { title: "A Japanese Town That Lost Its Words", source: "YouTube", language: "English → Japanese", progress: 21, minutes: "9 min", color: "amber" },
];

export default function DashboardPage() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const [vocabulary] = usePersistentState(STORAGE_KEYS.vocabulary, initialVocabulary);
  const [history] = usePersistentState(STORAGE_KEYS.history, initialHistory);
  const [sentences] = usePersistentState(STORAGE_KEYS.savedSentences, initialSavedSentences);
  const [reviewEvents] = usePersistentState<ReviewEvent[]>(STORAGE_KEYS.reviewEvents, []);
  const [dailyGoal, setDailyGoal] = usePersistentState<DailyGoalSettings>(STORAGE_KEYS.dailyGoal, initialDailyGoal);
  const userVocabulary = vocabulary.filter((item) => !item.isSample && hasVocabularyAnswer(item));
  const userHistory = history.filter((session) => !session.isSample);
  const totalMinutes = userHistory.reduce((total, session) => total + session.durationMinutes, 0);
  const recentWords = userVocabulary.slice(0, 4);
  const reviewItems = [
    ...userVocabulary.map((item) => ({ id: item.id, reviewState: item.reviewState })),
    ...sentences.filter(hasSavedSentenceAnswer).map((item) => ({ id: item.id, reviewState: item.reviewState })),
  ];
  const statusCounts = now ? countReviewStatuses(reviewItems, now) : {};
  const reviewsToday = now ? getReviewsOnDay(reviewEvents, now) : 0;
  const currentStreak = now ? calculateReviewStreak(reviewEvents, now) : 0;
  const recallRate = calculateRecallRate(reviewEvents);
  const xp = calculateXp(reviewEvents, userHistory);
  const achievements = getAchievements(reviewEvents, userHistory);
  const goalProgress = Math.min(100, Math.round(reviewsToday / Math.max(1, dailyGoal.dailyReviewTarget) * 100));
  const weeklyMinutes = now ? getRecentActivityMinutes(userHistory, now) : Array(7).fill(0);

  function pronounce(text: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }

  return (
    <AppShell>
      <header className="page-header dashboard-header">
        <div><span className="page-eyebrow">YOUR LEARNING SPACE</span><h1>Welcome back, Alex!</h1></div>
        <Link className="primary-button" href="/learn"><Play size={16} /> Continue Learning</Link>
      </header>

      <section className="stats-grid">
        <article className="stat-card"><span className="stat-icon indigo"><Clock3 size={18}/></span><div><span>Total learning time</span><strong>{Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m</strong><small>Based on recorded sessions</small></div></article>
        <article className="stat-card"><span className="stat-icon violet"><TrendingUp size={18}/></span><div><span>Words saved</span><strong>{userVocabulary.length}</strong><small>Only words with a saved meaning</small></div></article>
        <article className="stat-card"><span className="stat-icon green"><Play size={18}/></span><div><span>Reviews today</span><strong>{reviewsToday}</strong><small>Target: {dailyGoal.dailyReviewTarget}</small></div></article>
        <article className="stat-card"><span className="stat-icon orange"><Flame size={18}/></span><div><span>Review streak</span><strong>{currentStreak} days</strong><small>Calculated from review events</small></div></article>
        <article className="stat-card"><span className="stat-icon indigo"><TrendingUp size={18}/></span><div><span>Recall rate</span><strong>{recallRate}%</strong><small>Good, hard, and easy ratings</small></div></article>
      </section>

      <div className="dashboard-grid">
        <section className="content-card continue-card">
          <div className="card-heading"><div><span className="page-eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2>Continue Learning</h2></div><Link href="/learn">View all</Link></div>
          <div className="continue-list">
            {videos.map((video) => (
              <Link className="continue-row" href="/learn" key={video.title}>
                <div className={`video-thumb ${video.color}`}><span>{video.title.charAt(0)}</span><b><Play size={12} fill="currentColor"/></b></div>
                <div className="continue-info"><strong>{video.title}</strong><span>{video.source} · {video.language}</span><div className="progress-track"><i style={{width: `${video.progress}%`}} /></div></div>
                <div className="continue-meta"><strong>{video.progress}%</strong><span>{video.minutes}</span></div>
              </Link>
            ))}
          </div>
        </section>

        <section className="content-card goals-card">
          <div className="card-heading"><div><span className="page-eyebrow">TODAY</span><h2>Daily goals</h2></div><Trophy size={20}/></div>
          <div className="goal-ring"><div><strong>—</strong><span>no goal data</span></div></div>
          <p className="goal-summary">{reviewsToday} of {dailyGoal.dailyReviewTarget} reviews completed today</p>
          <div className="goal-ring goal-ring-live" style={{background: `conic-gradient(#6366f1 0 ${goalProgress}%, #edf1f5 ${goalProgress}% 100%)`}}><div><strong>{goalProgress}%</strong><span>review goal</span></div></div>
          <div className="goal-lines">
            <div><span>Reviews completed</span><strong>{reviewsToday} / {dailyGoal.dailyReviewTarget}</strong></div><div className="progress-track"><i style={{width: `${goalProgress}%`}} /></div>
            <div><span>Due items</span><strong>{(statusCounts.due ?? 0) + (statusCounts.overdue ?? 0)} due</strong></div><div className="progress-track violet-track"><i style={{width: `${Math.min(100, ((statusCounts.due ?? 0) + (statusCounts.overdue ?? 0)) / Math.max(1, reviewItems.length) * 100)}%`}} /></div>
            <label className="goal-target"><span>Daily target</span><input aria-label="Daily review target" type="number" min="1" max="100" value={dailyGoal.dailyReviewTarget} onChange={(event) => setDailyGoal({dailyReviewTarget: Math.max(1, Math.min(100, Number(event.target.value) || 1))})} /></label>
          </div>
        </section>
      </div>

      <section className="recommended-section">
        <div className="card-heading"><div><span className="page-eyebrow">FOR YOU</span><h2>Recommended videos</h2></div><Link href="/learn">Explore lessons</Link></div>
        <div className="recommend-grid">
          {[
            ["The Psychology of Everyday Choices", "English → Vietnamese", "Intermediate", "14 min"],
            ["Why We Remember Certain Moments", "English → Japanese", "Advanced", "11 min"],
            ["A Simple Guide to Better Conversations", "English → Spanish", "Beginner", "8 min"],
          ].map(([title, pair, level, time]) => (
            <Link className="recommend-card" href="/learn" key={title}>
              <div className="recommend-thumb"><Play size={18} fill="currentColor" /></div>
              <span className="recommend-pair">{pair}</span>
              <h3>{title}</h3>
              <div><span>{level}</span><span>{time}</span></div>
            </Link>
          ))}
        </div>
      </section>

      <section className="content-card dashboard-weekly">
        <div className="card-heading"><div><span className="page-eyebrow">WEEKLY PROGRESS</span><h2>Your learning rhythm</h2></div><a href="/history">See history</a></div>
        <div className="mini-week">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, index) => {
            const height = weeklyMinutes[index];
            const max = Math.max(1, ...weeklyMinutes);
            return <div className="mini-week-day" key={day}><span className="mini-week-value">{height}m</span><i style={{height: ((height / max) * 100) + "%"}}/><span>{day}</span></div>;
          })}
        </div>
      </section>

      <section className="content-card recent-vocabulary">
        <div className="card-heading"><div><span className="page-eyebrow">RECENT VOCABULARY</span><h2>Words to remember</h2></div><a href="/vocabulary">View vocabulary</a></div>
        <div className="word-list">
          {recentWords.length ? recentWords.map((item) => <div className="word-row" key={item.id}><button aria-label={`Hear ${item.word}`} onClick={() => pronounce(item.word)}><Volume2 size={14}/></button><strong>{item.word}</strong><span>{item.translation}</span><small>{item.partOfSpeech}</small></div>) : <p className="empty-state">Save vocabulary during a lesson to see it here.</p>}
        </div>
      </section>

      <section className="content-card motivation-card">
        <div className="card-heading"><div><span className="page-eyebrow">REAL ACTIVITY</span><h2>Momentum you earned</h2></div><Award size={20}/></div>
        <div className="motivation-grid"><div><strong>{xp} XP</strong><span>from reviews and study sessions</span></div><div><strong>{achievements.filter((achievement) => achievement.unlocked).length}/{achievements.length}</strong><span>achievements unlocked</span></div><div><strong>{currentStreak} days</strong><span>current review streak</span></div></div>
        <div className="achievement-list">{achievements.map((achievement) => <span className={achievement.unlocked ? "achievement unlocked" : "achievement"} key={achievement.id}>{achievement.unlocked ? "✓" : "○"} {achievement.title}</span>)}</div>
      </section>
    </AppShell>
  );
}
