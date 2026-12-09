"use client";

import AppShell from "../components/AppShell";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Clock3, Flame, Play, TrendingUp, Trophy, Volume2 } from "lucide-react";
import { initialHistory, initialVocabulary, STORAGE_KEYS } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";
import { calculateCurrentStreak, getRecentActivityMinutes } from "../lib/progress";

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
  const userVocabulary = vocabulary.filter((item) => !item.isSample);
  const userHistory = history.filter((session) => !session.isSample);
  const totalMinutes = userHistory.reduce((total, session) => total + session.durationMinutes, 0);
  const recentWords = userVocabulary.slice(0, 4);
  const currentStreak = now ? calculateCurrentStreak(userHistory, now) : 0;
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
        <article className="stat-card"><span className="stat-icon violet"><TrendingUp size={18}/></span><div><span>Words saved</span><strong>{userVocabulary.length}</strong><small>Sample terms excluded</small></div></article>
        <article className="stat-card"><span className="stat-icon green"><Play size={18}/></span><div><span>Videos watched</span><strong>{userHistory.length}</strong><small>Based on recorded sessions</small></div></article>
        <article className="stat-card"><span className="stat-icon orange"><Flame size={18}/></span><div><span>Learning streak</span><strong>{currentStreak} days</strong><small>Calculated from dated activity</small></div></article>
      </section>

      <div className="dashboard-grid">
        <section className="content-card continue-card">
          <div className="card-heading"><div><span className="page-eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2>Continue Learning</h2></div><a href="/learn">View all</a></div>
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
          <div className="goal-lines">
            <div><span>Learning minutes</span><strong>{totalMinutes} recorded</strong></div><div className="progress-track"><i style={{width: "0%"}} /></div>
            <div><span>Vocabulary target</span><strong>{userVocabulary.length} saved</strong></div><div className="progress-track violet-track"><i style={{width: "0%"}} /></div>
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
    </AppShell>
  );
}
