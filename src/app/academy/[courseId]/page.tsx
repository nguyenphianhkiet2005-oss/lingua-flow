"use client";

import Link from "next/link";
import { ArrowLeft, BookOpen, ChevronRight } from "lucide-react";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import AppShell from "../../components/AppShell";
import { getPublicCourse } from "../../../lib/academy/catalog";

export default function AcademyCoursePage() { return <Suspense fallback={<div className="loading-state">Loading course…</div>}><AcademyCourseContent /></Suspense>; }

function AcademyCourseContent() {
  const params = useParams<{ courseId: string }>();
  const course = getPublicCourse(params.courseId);
  if (!course) return <AppShell><section className="empty-state"><h1>Course not found</h1><Link href="/academy">Back to Academy</Link></section></AppShell>;
  return <AppShell><header className="page-header"><div><Link className="back-link" href="/academy"><ArrowLeft size={15}/> Academy</Link><span className="page-eyebrow">{course.subject.toUpperCase()} · LOCAL PREVIEW</span><h1>{course.title}</h1><p>{course.description}</p></div></header>{course.units.map((unit) => <section className="content-card academy-unit" key={unit.id}><div className="card-heading"><div><span className="page-eyebrow">UNIT {unit.id.slice(-1)}</span><h2>{unit.title}</h2></div><BookOpen size={20}/></div><div className="academy-lesson-list">{unit.lessons.map((lesson, index) => <Link className="academy-lesson-row" href={`/academy/${course.id}/${lesson.id}`} key={lesson.id}><span className="lesson-number">{String(index + 1).padStart(2, "0")}</span><span><strong>{lesson.title}</strong><small>{lesson.estimatedMinutes} min · {lesson.exercises.length} exercises · Language + Subject</small></span><ChevronRight size={17}/></Link>)}</div></section>)}</AppShell>;
}
