"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, CircleHelp, Languages, Lightbulb, RotateCcw, Send, Target } from "lucide-react";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useSyncExternalStore, type ReactNode } from "react";
import type { Exercise } from "../../../../lib/content/types";
import AppShell from "../../../components/AppShell";
import usePersistentState from "../../../lib/usePersistentState";
import { getCourse, getLessonForCourse, getPublicLessonForCourse } from "../../../../lib/academy/catalog";
import { createLessonAttempt, recordAttemptAnswer, submitUnifiedAttempt, assessLessonAttempt, type LessonAttempt } from "../../../../lib/academy/attempts";

import { isCorrectResponse } from "../../../../lib/content/dual-mastery";

type Attempt = LessonAttempt;
type AcademyProgress = { currentAttemptId?: string; attempts: Attempt[] };
const PROGRESS_KEY = "linguaflow.academy.progress.v2";

export default function AcademyLessonPage() {
  return <Suspense fallback={<div className="loading-state">Loading lesson…</div>}><AcademyLessonContent /></Suspense>;
}

function AcademyLessonContent() {
  const params = useParams<{ courseId: string; lessonId: string }>();
  const searchParams = useSearchParams();
  const course = getCourse(params.courseId);
  const localPreview = useSyncExternalStore(() => () => undefined, () => searchParams.get("preview") === "1" && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname), () => false);
  const lesson = localPreview ? getLessonForCourse(params.courseId, params.lessonId) : getPublicLessonForCourse(params.courseId, params.lessonId);
  const [progress, setProgress] = usePersistentState<AcademyProgress>(PROGRESS_KEY, { attempts: [] });

  if (!lesson || !course) return <AppShell><section className="empty-state"><h1>Lesson unavailable</h1><p>This lesson is not published. Open it from Founder Preview on localhost to inspect pending content.</p><Link href="/preview">Back to Founder Preview</Link></section></AppShell>;

  const languageExercises = lesson.exercises.filter((exercise) => exercise.domain === "language");
  const subjectExercises = lesson.exercises.filter((exercise) => exercise.domain === "subject");
  const allExercises = [...languageExercises, ...subjectExercises];
  const attempts = (progress.attempts ?? []).filter((attempt) => attempt.lessonId === lesson.id && attempt.lessonVersion === lesson.version);
  const current = attempts.find((attempt) => attempt.id === progress.currentAttemptId) ?? attempts.at(-1);
  const active = current?.status === "in_progress" ? current : undefined;
  const historical = attempts.filter((attempt) => attempt.status === "submitted" || attempt.status === "reviewing");
  const visibleAnswers = current?.answers ?? {};
  const isSubmitted = current?.status === "submitted" || current?.status === "reviewing";
  const completionValue = current ? assessLessonAttempt(current, lesson).completion : 0;
  const beginAttempt = () => {
    const id = crypto.randomUUID();
    setProgress((previous) => ({ ...previous, currentAttemptId: id, attempts: [...(previous.attempts ?? []), createLessonAttempt(id, lesson)] }));
  };
  const updateAnswer = (id: string, value: string) => {
    const exercise = allExercises.find((item) => item.id === id);
    if (!active || !exercise) return;
    setProgress((previous) => ({ ...previous, attempts: previous.attempts.map((attempt) => attempt.id === active.id ? recordAttemptAnswer(attempt, exercise, value, allExercises.length) : attempt) }));
  };
  const submit = () => {
    if (!active || completionValue !== 100) return;
    setProgress((previous) => ({ ...previous, attempts: previous.attempts.map((attempt) => attempt.id === active.id ? submitUnifiedAttempt(attempt, lesson) : attempt) }));
  };
  const updateReflection = (reflection: string) => {
    if (!active) return;
    setProgress((previous) => ({ ...previous, attempts: previous.attempts.map((attempt) => attempt.id === active.id && attempt.status === "in_progress" ? { ...attempt, reflection } : attempt) }));
  };
  return <AppShell><header className="page-header academy-lesson-header"><div><Link className="back-link" href={"/academy/" + course.id}><ArrowLeft size={15}/> {course.title}</Link><span className="page-eyebrow">LOCAL MAINTAINER PREVIEW · DRAFT</span><h1>{lesson.title}</h1><p>{lesson.estimatedMinutes} minutes · {lesson.subject} · {lesson.exercises.length} exercises</p></div>{historical.length > 0 && <span className="completion-badge"><CheckCircle2 size={16}/> {historical.length} completed attempt{historical.length > 1 ? "s" : ""}</span>}</header><div className="academy-lesson-layout"><main><section className="content-card passage-card"><span className="page-eyebrow">READING PASSAGE</span><p className="academy-passage">{lesson.originalContent}</p><div className="explanation-box"><Languages size={18}/><div><strong>Vietnamese explanation</strong><p>{lesson.vietnameseExplanation ?? (lesson.languageObjectives[0]?.description ?? "Lesson objective") + " Nội dung này giúp bạn sử dụng từ vựng trong ngữ cảnh thực tế."}</p></div></div></section><LearningKit lesson={lesson}/><ExerciseGroup title="Language exercises" icon={<Languages size={18}/>} items={languageExercises} answers={visibleAnswers} submitted={isSubmitted} locked={!active} onAnswer={updateAnswer}/>{subjectExercises.length > 0 && <ExerciseGroup title="Subject exercises" icon={<Target size={18}/>} items={subjectExercises} answers={visibleAnswers} submitted={isSubmitted} locked={!active} onAnswer={updateAnswer}/>}<div className="academy-actions">{isSubmitted ? <button className="secondary-button" onClick={beginAttempt}><RotateCcw size={16}/> Try again</button> : current || active ? <><span className="muted-copy">{completionValue}% complete · {current ? assessLessonAttempt(current, lesson).answeredExerciseIds.length : 0}/{allExercises.length} answered</span><button className="primary-button" disabled={completionValue < 100} onClick={submit}><Send size={16}/> Submit attempt</button></> : <button className="primary-button" onClick={beginAttempt}><Send size={16}/> Start lesson</button>}</div></main><aside className="academy-results"><section className="content-card"><span className="page-eyebrow">DUAL MASTERY RESULTS</span><h2>Evidence, not a mastery claim</h2>{isSubmitted ? <><div className="score-pair"><div><Languages size={18}/><strong>{current?.assessment?.language.score === undefined ? "Not assessed" : current.assessment.language.score + "%"}</strong><span>Language accuracy</span></div><div><Target size={18}/><strong>{!lesson.subjectObjectives.length ? "Not applicable" : current?.assessment?.subject.score === undefined ? "Not assessed" : current.assessment.subject.score + "%"}</strong><span>Subject accuracy</span></div></div><p className="muted-copy">Attempt {current?.id.slice(-8)} · {current?.correct}/{current?.attempted} correct. Review history is preserved.</p></> : <div className="empty-result"><CircleHelp size={22}/><p>Start an attempt. Incomplete work is saved but never marked completed.</p></div>}</section><section className="content-card"><span className="page-eyebrow">PRACTICAL APPLICATION</span><h2>Explain it simply</h2><p>{lesson.realWorldApplication ?? "Structured real-world application is pending editorial enrichment for this draft."}</p><textarea aria-label="Practical application reflection" placeholder="I can apply this idea by…" disabled={!active} value={current?.reflection ?? ""} onChange={(event) => updateReflection(event.target.value)} /></section></aside></div></AppShell>;
}

function LearningKit({ lesson }: { lesson: NonNullable<ReturnType<typeof getLessonForCourse>> }) {
  const sections = [["Grammar", lesson.grammarNotes], ["Sentence structure", lesson.sentenceStructure], ["Pronunciation", lesson.pronunciationGuide]].filter(([, value]) => value);
  return <section className="content-card learning-kit"><div className="card-heading"><div><span className="page-eyebrow">LANGUAGE TOOLKIT</span><h2>Understand the lesson</h2></div><Lightbulb size={18}/></div>{sections.length ? sections.map(([title, value]) => <div className="toolkit-row" key={title}><strong>{title}</strong><p>{value}</p></div>) : <p className="muted-copy">Editorial language notes are pending for this draft.</p>}{lesson.vocabularyEntries?.length ? <div className="toolkit-row"><strong>Vocabulary</strong><ul>{lesson.vocabularyEntries.map((entry) => <li key={entry.term}><b>{entry.term}</b> — {entry.translation} ({entry.pronunciation}) · {entry.example}</li>)}</ul></div> : null}</section>;
}

function ExerciseGroup({ title, icon, items, answers, submitted, locked, onAnswer }: { title: string; icon: ReactNode; items: Exercise[]; answers: Record<string, string>; submitted: boolean; locked: boolean; onAnswer: (id: string, value: string) => void }) {
  return <section className="content-card exercise-group"><div className="card-heading"><div><span className="page-eyebrow">PRACTICE</span><h2>{title}</h2></div>{icon}</div>{items.map((item, index) => <article className="exercise-item" key={item.id}><div className="exercise-prompt"><span>{index + 1}</span><strong>{item.prompt}</strong></div>{item.type === "multiple_choice" || item.type === "true_false" ? <div className="choice-grid">{item.choices?.map((choice) => <button type="button" className={answers[item.id] === choice ? "choice selected" : "choice"} key={choice} disabled={locked} onClick={() => onAnswer(item.id, choice)}>{choice}</button>)}</div> : <input disabled={locked} value={answers[item.id] ?? ""} onChange={(event) => onAnswer(item.id, event.target.value)} placeholder="Type your answer" aria-label={item.prompt}/>} {submitted && <div className={isCorrectResponse(item, { exerciseId: item.id, answer: answers[item.id] ?? "" }) ? "answer-feedback correct" : "answer-feedback incorrect"}><Lightbulb size={15}/><span>{isCorrectResponse(item, { exerciseId: item.id, answer: answers[item.id] ?? "" }) ? "Correct" : "Review: " + item.explanation}</span></div>}</article>)}</section>;
}
