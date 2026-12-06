"use client";

import AppShell from "../components/AppShell";
import { CalendarDays, Clock3, Flame, Play, Trophy, Trash2 } from "lucide-react";
import { initialHistory, STORAGE_KEYS } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";

export default function HistoryPage() {
  const [sessions, setSessions, ready] = usePersistentState(STORAGE_KEYS.history, initialHistory);
  const minutes = sessions.reduce((total, session) => total + session.durationMinutes, 0);
  const learned = sessions.reduce((total, session) => total + session.wordsLearned, 0);
  const days = [42, 68, 35, 82, 56, 74, Math.min(100, 25 + sessions.length * 8)];
  return (
    <AppShell>
      <header className="page-header"><div><span className="page-eyebrow">LEARNING OVERVIEW</span><h1>Learning History</h1></div><button className="secondary-button"><CalendarDays size={16}/> Last 7 days</button></header>
      {!ready ? <div className="review-empty">Loading your learning history…</div> : sessions.length ? (
        <>
          <section className="stats-grid">
            <article className="stat-card"><span className="stat-icon indigo"><Clock3 size={18}/></span><div><span>Learning time</span><strong>{Math.floor(minutes / 60)}h {minutes % 60}m</strong><small>Recent sessions</small></div></article>
            <article className="stat-card"><span className="stat-icon violet"><Trophy size={18}/></span><div><span>Words learned</span><strong>{learned}</strong><small>From recent sessions</small></div></article>
            <article className="stat-card"><span className="stat-icon green"><CalendarDays size={18}/></span><div><span>Sessions</span><strong>{sessions.length}</strong><small>In your history</small></div></article>
            <article className="stat-card"><span className="stat-icon orange"><Flame size={18}/></span><div><span>Current streak</span><strong>12 days</strong><small>Keep it going</small></div></article>
          </section>
          <div className="history-grid">
            <section className="content-card activity-card">
              <div className="card-heading"><div><span className="page-eyebrow">ACTIVITY</span><h2>Weekly learning</h2></div><strong>{minutes} min</strong></div>
              <div className="bar-chart">{days.map((height, index) => <div key={index}><i style={{height: `${height}%`}} /><span>{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][index]}</span></div>)}</div>
            </section>
            <section className="content-card streak-card">
              <div className="card-heading"><div><span className="page-eyebrow">CONSISTENCY</span><h2>Streak</h2></div></div>
              <div className="streak-number"><Flame size={28}/><strong>12</strong><span>days</span></div>
              <div className="streak-days">{["M","T","W","T","F","S","S"].map((day,index) => <div className={index < 5 ? "complete" : ""} key={`${day}${index}`}>{index < 5 ? "✓" : day}</div>)}</div>
            </section>
          </div>
          <section className="content-card sessions-card">
            <div className="card-heading"><div><span className="page-eyebrow">RECENT SESSIONS</span><h2>Watched videos</h2></div><button onClick={() => setSessions([])} aria-label="Clear learning history"><Trash2 size={15}/> Clear</button></div>
            {sessions.map((session) => (
              <a className="session-row" href="/learn" key={session.id}><div className="session-thumb"><Play size={14} fill="currentColor"/></div><div><strong>{session.title}</strong><span>{session.watchedAt} · {session.languagePair}</span></div><div><strong>{session.durationMinutes} min</strong><span>Learning time</span></div><div><strong>{session.wordsLearned} words</strong><span>Words learned</span></div></a>
            ))}
          </section>
        </>
      ) : (
        <div className="review-empty"><strong>No learning history yet</strong><span>Start a video lesson and your recent activity will appear here.</span><a className="primary-button" href="/learn">Start learning</a></div>
      )}
    </AppShell>
  );
}
