"use client";

import AppShell from "../components/AppShell";
import { Clock3, Flame, Play, TrendingUp, Trophy } from "lucide-react";
import { initialHistory, initialVocabulary, STORAGE_KEYS } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";

const videos = [
  { title: "The Power of Consistency", source: "TED-Ed", language: "English → Vietnamese", progress: 68, minutes: "12 min", color: "green" },
  { title: "How Great Leaders Inspire Action", source: "TED", language: "English → Vietnamese", progress: 42, minutes: "18 min", color: "blue" },
  { title: "A Japanese Town That Lost Its Words", source: "YouTube", language: "English → Japanese", progress: 21, minutes: "9 min", color: "amber" },
];

export default function DashboardPage() {
  const [vocabulary] = usePersistentState(STORAGE_KEYS.vocabulary, initialVocabulary);
  const [history] = usePersistentState(STORAGE_KEYS.history, initialHistory);
  const extraWords = Math.max(0, vocabulary.length - initialVocabulary.length);
  const totalMinutes = history.reduce((total, session) => total + session.durationMinutes, 0);
  const recentWords = vocabulary.slice(0, 4);
  return (
    <AppShell>
      <header className="page-header dashboard-header">
        <div><span className="page-eyebrow">YOUR LEARNING SPACE</span><h1>Welcome back, Alex!</h1></div>
        <a className="primary-button" href="/learn"><Play size={16} /> Continue Learning</a>
      </header>

      <section className="stats-grid">
        <article className="stat-card"><span className="stat-icon indigo"><Clock3 size={18}/></span><div><span>Total learning time</span><strong>{Math.floor((18 * 60 + 42 + totalMinutes) / 60)}h {(18 * 60 + 42 + totalMinutes) % 60}m</strong><small>+2h 18m this week</small></div></article>
        <article className="stat-card"><span className="stat-icon violet"><TrendingUp size={18}/></span><div><span>Words learned</span><strong>{248 + extraWords}</strong><small>{vocabulary.length} saved in this browser</small></div></article>
        <article className="stat-card"><span className="stat-icon green"><Play size={18}/></span><div><span>Videos watched</span><strong>{37 + Math.max(0, history.length - 3)}</strong><small>{history.length} recent sessions</small></div></article>
        <article className="stat-card"><span className="stat-icon orange"><Flame size={18}/></span><div><span>Learning streak</span><strong>12 days</strong><small>Personal best: 18</small></div></article>
      </section>

      <div className="dashboard-grid">
        <section className="content-card continue-card">
          <div className="card-heading"><div><span className="page-eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2>Continue Learning</h2></div><a href="/learn">View all</a></div>
          <div className="continue-list">
            {videos.map((video) => (
              <a className="continue-row" href="/learn" key={video.title}>
                <div className={`video-thumb ${video.color}`}><span>{video.title.charAt(0)}</span><b><Play size={12} fill="currentColor"/></b></div>
                <div className="continue-info"><strong>{video.title}</strong><span>{video.source} · {video.language}</span><div className="progress-track"><i style={{width: `${video.progress}%`}} /></div></div>
                <div className="continue-meta"><strong>{video.progress}%</strong><span>{video.minutes}</span></div>
              </a>
            ))}
          </div>
        </section>

        <section className="content-card goals-card">
          <div className="card-heading"><div><span className="page-eyebrow">TODAY</span><h2>Daily goals</h2></div><Trophy size={20}/></div>
          <div className="goal-ring"><div><strong>72%</strong><span>overall</span></div></div>
          <div className="goal-lines">
            <div><span>Learning minutes</span><strong>18 / 25</strong></div><div className="progress-track"><i style={{width:"72%"}} /></div>
            <div><span>Vocabulary target</span><strong>8 / 12</strong></div><div className="progress-track violet-track"><i style={{width:"67%"}} /></div>
          </div>
        </section>
      </div>

      <section className="recommended-section">
        <div className="card-heading"><div><span className="page-eyebrow">FOR YOU</span><h2>Recommended videos</h2></div><button>View recommendations</button></div>
        <div className="recommend-grid">
          {[
            ["The Psychology of Everyday Choices", "English → Vietnamese", "Intermediate", "14 min"],
            ["Why We Remember Certain Moments", "English → Japanese", "Advanced", "11 min"],
            ["A Simple Guide to Better Conversations", "English → Spanish", "Beginner", "8 min"],
          ].map(([title, pair, level, time]) => (
            <a className="recommend-card" href="/learn" key={title}>
              <div className="recommend-thumb"><Play size={18} fill="currentColor" /></div>
              <span className="recommend-pair">{pair}</span>
              <h3>{title}</h3>
              <div><span>{level}</span><span>{time}</span></div>
            </a>
          ))}
        </div>
      </section>

      <section className="content-card dashboard-weekly">
        <div className="card-heading"><div><span className="page-eyebrow">WEEKLY PROGRESS</span><h2>Your learning rhythm</h2></div><a href="/history">See history</a></div>
        <div className="mini-week">
          {[["Mon",42],["Tue",68],["Wed",35],["Thu",82],["Fri",56],["Sat",74],["Sun",28]].map(([day, height]) => (
            <div className="mini-week-day" key={day}><span className="mini-week-value">{height}m</span><i style={{height: `${height}%`}}/><span>{day}</span></div>
          ))}
        </div>
      </section>

      <section className="content-card recent-vocabulary">
        <div className="card-heading"><div><span className="page-eyebrow">RECENT VOCABULARY</span><h2>Words to remember</h2></div><a href="/vocabulary">View vocabulary</a></div>
        <div className="word-list">
          {recentWords.map((item) => <div className="word-row" key={item.id}><button aria-label={`Hear ${item.word}`}>▶</button><strong>{item.word}</strong><span>{item.translation}</span><small>{item.partOfSpeech}</small></div>)}
        </div>
      </section>
    </AppShell>
  );
}
