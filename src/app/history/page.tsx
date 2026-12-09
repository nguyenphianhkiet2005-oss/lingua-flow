"use client";

import { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import Link from "next/link";
import { CalendarDays, Clock3, Flame, Play, Trophy, Trash2 } from "lucide-react";
import { initialHistory, STORAGE_KEYS } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";
import { calculateCurrentStreak, getRecentActivityMinutes } from "../lib/progress";

export default function HistoryPage() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const [sessions, setSessions, ready] = usePersistentState(STORAGE_KEYS.history, initialHistory);
  const userSessions = sessions.filter((session) => !session.isSample);
  const [period, setPeriod] = useState<"7" | "30">("7");
  const minutes = userSessions.reduce((total, session) => total + session.durationMinutes, 0);
  const learned = userSessions.reduce((total, session) => total + session.wordsLearned, 0);
  const currentStreak = now ? calculateCurrentStreak(userSessions, now) : 0;
  const activityDays = period === "7"
    ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    : Array.from({ length: 30 }, (_, index) => String(index + 1));
  const activityValues = period === "7"
    ? now ? getRecentActivityMinutes(userSessions, now) : Array(7).fill(0)
    : now ? getRecentActivityMinutes(userSessions, now, 30) : Array(30).fill(0);
  return (
    <AppShell>
      <header className="page-header"><div><span className="page-eyebrow">LEARNING OVERVIEW</span><h1>Learning History</h1></div><label className="history-period"><CalendarDays size={16}/><select aria-label="History period" value={period} onChange={(event) => setPeriod(event.target.value as "7" | "30")}><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></label></header>
      {!ready ? <div className="review-empty">Loading your learning history…</div> : userSessions.length ? (
        <>
          <section className="stats-grid">
            <article className="stat-card"><span className="stat-icon indigo"><Clock3 size={18}/></span><div><span>Learning time</span><strong>{Math.floor(minutes / 60)}h {minutes % 60}m</strong><small>Recent sessions</small></div></article>
            <article className="stat-card"><span className="stat-icon violet"><Trophy size={18}/></span><div><span>Words learned</span><strong>{learned}</strong><small>From recent sessions</small></div></article>
            <article className="stat-card"><span className="stat-icon green"><CalendarDays size={18}/></span><div><span>Sessions</span><strong>{userSessions.length}</strong><small>In your history</small></div></article>
            <article className="stat-card"><span className="stat-icon orange"><Flame size={18}/></span><div><span>Current streak</span><strong>{currentStreak} days</strong><small>Calculated from dated activity</small></div></article>
          </section>
          <div className="history-grid">
            <section className="content-card activity-card">
              <div className="card-heading"><div><span className="page-eyebrow">ACTIVITY</span><h2>{period === "7" ? "Weekly learning" : "Monthly learning"}</h2></div><strong>{minutes} min</strong></div>
              <div className={period === "7" ? "bar-chart" : "bar-chart monthly-chart"}>{activityDays.map((day, index) => <div key={`${day}-${index}`}><i style={{height: `${activityValues[index]}%`}} /><span>{day}</span></div>)}</div>
            </section>
            <section className="content-card streak-card">
              <div className="card-heading"><div><span className="page-eyebrow">CONSISTENCY</span><h2>Streak</h2></div></div>
              <div className="streak-number"><Flame size={28}/><strong>{currentStreak}</strong><span>days</span></div>
              <div className="streak-days">{["M","T","W","T","F","S","S"].map((day,index) => <div key={`${day}${index}`}>{day}</div>)}</div>
            </section>
          </div>
          <section className="content-card sessions-card">
            <div className="card-heading"><div><span className="page-eyebrow">RECENT SESSIONS</span><h2>Watched videos</h2></div><button onClick={() => setSessions([])} aria-label="Clear learning history"><Trash2 size={15}/> Clear</button></div>
            {userSessions.map((session) => (
              <Link className="session-row" href="/learn" key={session.id}><div className="session-thumb"><Play size={14} fill="currentColor"/></div><div><strong>{session.title}</strong><span>{session.watchedAt} · {session.languagePair}</span></div><div><strong>{session.durationMinutes} min</strong><span>Learning time</span></div><div><strong>{session.wordsLearned} words</strong><span>Words learned</span></div></Link>
            ))}
          </section>
        </>
      ) : (
        <div className="review-empty"><strong>No learning history yet</strong><span>Start a video lesson and your recent activity will appear here.</span><Link className="primary-button" href="/learn">Start learning</Link></div>
      )}
    </AppShell>
  );
}
