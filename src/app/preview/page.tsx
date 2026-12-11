"use client";

import Link from "next/link";
import { ArrowRight, Eye, Search, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import { getAllDraftLessons, getCourseIdForLesson } from "../../lib/academy/catalog";
import type { CEFRLevel } from "../../lib/content/types";

const levels: Array<"All levels" | CEFRLevel> = ["All levels", "A0", "A1", "A2", "B1", "B2", "C1", "C2"];

export default function FounderPreviewPage() {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<(typeof levels)[number]>("All levels");
  const [subject, setSubject] = useState("All subjects");
  const lessons = useMemo(() => getAllDraftLessons().filter((lesson) => {
    const text = `${lesson.title} ${lesson.subject} ${lesson.originalContent}`.toLowerCase();
    return (!query.trim() || text.includes(query.trim().toLowerCase())) && (level === "All levels" || lesson.level === level) && (subject === "All subjects" || lesson.subject === subject);
  }).filter((lesson) => Boolean(getCourseIdForLesson(lesson.id))), [level, query, subject]);
  const subjects = [...new Set(getAllDraftLessons().map((lesson) => lesson.subject))].sort();
  return <AppShell><header className="page-header preview-header"><div><span className="page-eyebrow">FOUNDER PREVIEW MODE</span><h1>Study the product before publication.</h1><p>Browse real draft lessons locally, complete exercises, and save progress without changing the publication status.</p></div><Eye size={30}/></header><section className="academy-notice"><ShieldCheck size={20}/><div><strong>Local preview only</strong><p>These lessons remain pending review. Previewing content does not approve, publish, or upload it. Lesson access requires this explicit preview query.</p></div></section><section className="preview-toolbar content-card"><label className="preview-search"><Search size={16}/><span className="sr-only">Search lessons</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search lessons, subjects, or concepts" /></label><label>Level<select value={level} onChange={(event) => setLevel(event.target.value as (typeof levels)[number])}>{levels.map((item) => <option key={item}>{item}</option>)}</select></label><label>Subject<select value={subject} onChange={(event) => setSubject(event.target.value)}><option>All subjects</option>{subjects.map((item) => <option key={item}>{item}</option>)}</select></label></section><section className="preview-results"><div className="card-heading"><div><span className="page-eyebrow">DRAFT LIBRARY</span><h2>{lessons.length} lessons available for preview</h2></div></div>{lessons.length === 0 ? <div className="content-card empty-state"><h2>No matching lesson</h2><p>Try another level, subject, or search phrase.</p></div> : <div className="preview-grid">{lessons.map((lesson) => <article className="content-card preview-lesson" key={lesson.id}><div className="preview-lesson-top"><span className="status-pill">PENDING REVIEW</span><span>{lesson.level}</span></div><h3>{lesson.title}</h3><p>{lesson.subject} · {lesson.estimatedMinutes} min · {lesson.exercises.length} exercises</p><Link className="secondary-button" href={`/academy/${getCourseIdForLesson(lesson.id)}/${lesson.id}?preview=1`}>Open lesson <ArrowRight size={15}/></Link></article>)}</div>}</section></AppShell>;
}
