"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, RotateCcw, ShieldCheck, XCircle } from "lucide-react";
import AppShell from "../components/AppShell";
import usePersistentState from "../lib/usePersistentState";
import { getAllDraftLessons } from "../../lib/academy/catalog";
import { applyLocalReviewDecision, inspectLessonForReview, type LocalReviewRecord } from "../../lib/content/review-workflow";

const REVIEW_KEY = "linguaflow.content-review.v1";
type ReviewMap = Record<string, LocalReviewRecord>;

export default function ContentReviewPage() {
  const lessons = getAllDraftLessons();
  const [reviews, setReviews] = usePersistentState<ReviewMap>(REVIEW_KEY, {});
  const [selectedId, setSelectedId] = useState(lessons[0]?.id ?? "");
  const [reviewerId, setReviewerId] = useState("local-maintainer");
  const [notes, setNotes] = useState("");
  const selected = lessons.find((lesson) => lesson.id === selectedId) ?? lessons[0];
  const gate = selected ? inspectLessonForReview(selected) : null;
  const savedReview = selected ? reviews[selected.id] : undefined;

  function saveDecision(decision: LocalReviewRecord["decision"]) {
    if (!selected) return;
    const record: LocalReviewRecord = { lessonId: selected.id, previousStatus: selected.reviewStatus, decision, reviewerId, reviewContext: "founder_preview", notes, reviewedAt: new Date().toISOString() };
    try {
      applyLocalReviewDecision(selected, record);
      setReviews((current) => ({ ...current, [selected.id]: record }));
    } catch (error) {
      setNotes(error instanceof Error ? error.message : "Review could not be saved.");
    }
  }

  return <AppShell><header className="page-header"><div><span className="page-eyebrow">MAINTAINER WORKFLOW</span><h1>Review learning content safely.</h1><p>Inspect the publication gate, record a local review decision, and keep unverified lessons out of the published catalog.</p></div><ClipboardCheck size={30}/></header><section className="academy-notice"><ShieldCheck size={20}/><div><strong>Local-only review preview</strong><p>This screen records decisions on this device. It never publishes content or replaces human legal and editorial approval.</p></div></section><div className="review-layout"><section className="content-card review-queue"><div className="card-heading"><div><span className="page-eyebrow">DRAFT QUEUE</span><h2>{lessons.length} lessons to inspect</h2></div><button className="text-button" type="button" onClick={() => setReviews({})}><RotateCcw size={14}/> Reset local decisions</button></div><div className="review-list">{lessons.map((lesson) => { const decision = reviews[lesson.id]?.decision ?? lesson.reviewStatus; return <button className={lesson.id === selected?.id ? "review-row selected" : "review-row"} key={lesson.id} type="button" onClick={() => { setSelectedId(lesson.id); setNotes(""); }}><span><strong>{lesson.title}</strong><small>{lesson.level} · {lesson.subject}</small></span><span className={`review-status ${decision}`}>{decision.replace("_", " ")}</span></button>; })}</div></section>{selected && gate && <section className="content-card review-detail"><span className="page-eyebrow">CONTENT PASSPORT</span><h2>{selected.title}</h2><p className="muted-copy">{selected.subject} · {selected.level} · {selected.estimatedMinutes} minutes</p><div className={gate.publishable ? "gate-summary pass" : "gate-summary blocked"}>{gate.publishable ? <CheckCircle2 size={18}/> : <AlertTriangle size={18}/>}<div><strong>{gate.publishable ? "Publication gate passes" : "Publication blocked"}</strong><span>{gate.publishable ? "A maintainer may approve this lesson." : `${gate.errors.length} requirement(s) still need attention.`}</span></div></div><div className="gate-errors">{gate.errors.map((error) => <div key={error}><XCircle size={14}/><span>{error}</span></div>)}{gate.warnings.map((warning) => <div key={warning} className="warning"><AlertTriangle size={14}/><span>{warning}</span></div>)}</div><label className="review-field">Reviewer ID<input value={reviewerId} onChange={(event) => setReviewerId(event.target.value)} /></label><label className="review-field">Review notes<textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Record evidence, rights, and editorial notes." /></label><div className="review-actions"><button className="secondary-button" type="button" onClick={() => saveDecision("rejected")}>Reject</button><button className="secondary-button" type="button" onClick={() => saveDecision("withdrawn")}>Withdraw</button><button className="primary-button" type="button" disabled={!gate.publishable} onClick={() => saveDecision("approved")}>Approve only if gate passes</button></div>{savedReview && <p className="review-saved">Last local decision: <strong>{savedReview.decision.replace("_", " ")}</strong> at {new Date(savedReview.reviewedAt).toLocaleString()}</p>}</section>}</div></AppShell>;
}
