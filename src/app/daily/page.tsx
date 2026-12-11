"use client";

import Link from "next/link";
import { CalendarDays, ChevronRight, Filter, ShieldCheck } from "lucide-react";
import AppShell from "../components/AppShell";
import { getAllDraftLessons } from "../../lib/academy/catalog";
import { dailyNewsDrafts } from "../../lib/news/daily-news";
import { useState } from "react";

export default function DailyPage() {
  const [subject, setSubject] = useState("All topics");
  const lessons = getAllDraftLessons().filter((lesson) => subject === "All topics" || lesson.subject === subject);
  return <AppShell><header className="page-header"><div><span className="page-eyebrow">DAILY KNOWLEDGE · DAILY NEWS</span><h1>One useful idea today.</h1><p>Editorial learning with source, date, level, and review status visible at every step.</p></div><CalendarDays size={30}/></header><section className="academy-notice"><ShieldCheck size={20}/><div><strong>Approved-content policy</strong><p>News is never invented or copied into the product. A story is published only after a permitted source, dates, rights, paraphrase, quiz, and human review are recorded.</p></div></section><section className="daily-news-empty content-card"><span className="page-eyebrow">NEWS EDITORIAL QUEUE</span><h2>No verified Daily News story is published yet.</h2><p>{dailyNewsDrafts[0].vietnameseExplanation} The draft queue is ready for a maintainer to add a licensed source and bilingual learning fields.</p><span className="status-pill">PENDING REVIEW</span></section><div className="daily-toolbar"><Filter size={16}/><label htmlFor="daily-subject">Topic</label><select id="daily-subject" value={subject} onChange={(event) => setSubject(event.target.value)}><option>All topics</option><option>Technology</option><option>Business</option><option>Science</option></select><span>Today</span></div><section className="daily-grid">{lessons.slice(0, 12).map((lesson) => <article className="content-card daily-card" key={lesson.id}><span className="page-eyebrow">{lesson.subject} · {lesson.level} · DRAFT PREVIEW</span><h2>{lesson.title}</h2><p>{lesson.originalContent}</p><div className="daily-card-footer"><span>{lesson.estimatedMinutes} min · {lesson.exercises.length} exercises</span><Link className="secondary-button" href={`/academy/${lesson.subject === "Technology" ? "technology-cybersecurity" : lesson.subject === "Business" ? "business-foundations" : lesson.subject === "General English" ? "general-english" : "science-discovery"}/${lesson.id}`}>Study <ChevronRight size={15}/></Link></div></article>)}</section></AppShell>;
}
