"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, CircleHelp, Languages, Lightbulb, RotateCcw, Send, Target } from "lucide-react";
import { useParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import type { Exercise } from "../../../../lib/content/types";
import AppShell from "../../../components/AppShell";
import usePersistentState from "../../../lib/usePersistentState";
import { getCourse, getLessonForCourse } from "../../../../lib/academy/catalog";

type AcademyProgress = Record<string, { completed: boolean; languageScore: number; subjectScore: number }>;
const PROGRESS_KEY = "linguaflow.academy.progress.v1";

export default function AcademyLessonPage() { return <Suspense fallback={<div className="loading-state">Loading lesson…</div>}><AcademyLessonContent /></Suspense>; }

function AcademyLessonContent() {
  const params = useParams<{ courseId: string; lessonId: string }>();
  const course = getCourse(params.courseId);
  const lesson = getLessonForCourse(params.courseId, params.lessonId);
  const [progress, setProgress] = usePersistentState<AcademyProgress>(PROGRESS_KEY, {});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  if (!lesson || !course) return <AppShell><section className="empty-state"><h1>Lesson not found</h1><Link href="/academy">Back to Academy</Link></section></AppShell>;
  const languageExercises = lesson.exercises.filter((exercise) => exercise.domain === "language");
  const subjectExercises = lesson.exercises.filter((exercise) => exercise.domain === "subject");
  const score = (items: typeof lesson.exercises) => items.length ? Math.round(items.filter((item) => (answers[item.id] ?? "").trim().toLowerCase() === item.answer.trim().toLowerCase()).length / items.length * 100) : 0;
  const previous = progress[lesson.id];
  const languageScore = submitted ? (previous?.completed ? previous.languageScore : score(languageExercises)) : 0;
  const subjectScore = submitted ? (previous?.completed ? previous.subjectScore : score(subjectExercises)) : 0;
  const showResults = submitted || previous?.completed === true;
  const updateAnswer = (id: string, value: string) => setAnswers((current) => ({ ...current, [id]: value }));
  const submit = () => { const nextLanguageScore = score(languageExercises); const nextSubjectScore = score(subjectExercises); setSubmitted(true); setProgress((current) => ({ ...current, [lesson.id]: { completed: true, languageScore: nextLanguageScore, subjectScore: nextSubjectScore } })); };
  const reset = () => { setSubmitted(false); setAnswers({}); };
  return <AppShell><header className="page-header academy-lesson-header"><div><Link className="back-link" href={`/academy/${course.id}`}><ArrowLeft size={15}/> {course.title}</Link><span className="page-eyebrow">LOCAL MAINTAINER PREVIEW · DRAFT</span><h1>{lesson.title}</h1><p>{lesson.estimatedMinutes} minutes · {lesson.subject} · {lesson.exercises.length} exercises</p></div>{previous?.completed && <span className="completion-badge"><CheckCircle2 size={16}/> Completed</span>}</header><div className="academy-lesson-layout"><main><section className="content-card passage-card"><span className="page-eyebrow">READING PASSAGE</span><p className="academy-passage">{lesson.originalContent}</p><div className="explanation-box"><Languages size={18}/><div><strong>Vietnamese explanation</strong><p>{lesson.vietnameseExplanation ?? `${lesson.languageObjectives[0].description} Nội dung này giúp bạn hiểu khái niệm và sử dụng từ vựng trong ngữ cảnh thực tế.`}</p></div></div></section><LearningKit lesson={lesson}/><ExerciseGroup title="Language exercises" icon={<Languages size={18}/>} items={languageExercises} answers={answers} submitted={showResults} onAnswer={updateAnswer}/><ExerciseGroup title="Subject exercises" icon={<Target size={18}/>} items={subjectExercises} answers={answers} submitted={showResults} onAnswer={updateAnswer}/><div className="academy-actions">{showResults ? <button className="secondary-button" onClick={reset}><RotateCcw size={16}/> Try again</button> : <button className="primary-button" onClick={submit}><Send size={16}/> Submit lesson</button>}</div></main><aside className="academy-results"><section className="content-card"><span className="page-eyebrow">DUAL MASTERY RESULTS</span><h2>Your evidence</h2>{showResults ? <><div className="score-pair"><div><Languages size={18}/><strong>{languageScore}%</strong><span>Language Score</span></div><div><Target size={18}/><strong>{subjectScore}%</strong><span>Subject Score</span></div></div><p className="muted-copy">Scores reflect this lesson&apos;s answered exercises. They are not a claim of overall mastery.</p></> : <div className="empty-result"><CircleHelp size={22}/><p>Complete both exercise groups to see separate results.</p></div>}</section><section className="content-card"><span className="page-eyebrow">PRACTICAL APPLICATION</span><h2>Explain it simply</h2><p>{lesson.realWorldApplication ?? "Structured real-world application is pending editorial enrichment for this draft."}</p><textarea aria-label="Practical application reflection" placeholder="I can apply this idea by…" /></section></aside></div></AppShell>;
}

function LearningKit({ lesson }: { lesson: NonNullable<ReturnType<typeof getLessonForCourse>> }) {
  const sections = [["Grammar", lesson.grammarNotes], ["Sentence structure", lesson.sentenceStructure], ["Pronunciation", lesson.pronunciationGuide]].filter(([, value]) => value);
  return <section className="content-card learning-kit"><div className="card-heading"><div><span className="page-eyebrow">LANGUAGE TOOLKIT</span><h2>Understand the lesson</h2></div><Lightbulb size={18}/></div>{sections.length ? sections.map(([title, value]) => <div className="toolkit-row" key={title}><strong>{title}</strong><p>{value}</p></div>) : <p className="muted-copy">Grammar, pronunciation and sentence-structure notes are pending editorial enrichment for this draft. The exercises below use only the verified lesson passage and objectives.</p>}{lesson.vocabularyEntries?.length ? <div className="toolkit-row"><strong>Vocabulary</strong><ul>{lesson.vocabularyEntries.map((entry) => <li key={entry.term}><b>{entry.term}</b> — {entry.translation} ({entry.pronunciation})</li>)}</ul></div> : null}</section>;
}

function ExerciseGroup({ title, icon, items, answers, submitted, onAnswer }: { title: string; icon: ReactNode; items: Exercise[]; answers: Record<string, string>; submitted: boolean; onAnswer: (id: string, value: string) => void }) {
  return <section className="content-card exercise-group"><div className="card-heading"><div><span className="page-eyebrow">PRACTICE</span><h2>{title}</h2></div>{icon}</div>{items.map((item, index) => <article className="exercise-item" key={item.id}><div className="exercise-prompt"><span>{index + 1}</span><strong>{item.prompt}</strong></div>{item.type === "multiple_choice" || item.type === "true_false" ? <div className="choice-grid">{item.choices?.map((choice) => <button className={answers[item.id] === choice ? "choice selected" : "choice"} key={choice} onClick={() => onAnswer(item.id, choice)}>{choice}</button>)}</div> : <input value={answers[item.id] ?? ""} onChange={(event) => onAnswer(item.id, event.target.value)} placeholder="Type your answer" aria-label={item.prompt}/>} {submitted && <div className={(answers[item.id] ?? "").trim().toLowerCase() === item.answer.trim().toLowerCase() ? "answer-feedback correct" : "answer-feedback incorrect"}><Lightbulb size={15}/><span>{(answers[item.id] ?? "").trim().toLowerCase() === item.answer.trim().toLowerCase() ? "Correct" : `Review: ${item.explanation}`}</span></div>}</article>)}</section>;
}
