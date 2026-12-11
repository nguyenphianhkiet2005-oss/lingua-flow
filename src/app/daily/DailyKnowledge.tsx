"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Filter } from "lucide-react";
import { getPublicCourses } from "../../lib/academy/catalog";

const lessons = getPublicCourses().flatMap((course) =>
  course.units.flatMap((unit) => unit.lessons.map((lesson) => ({ courseId: course.id, lesson }))),
);
const subjects = [...new Set(lessons.map(({ lesson }) => lesson.subject))].sort();

export default function DailyKnowledge() {
  const [subject, setSubject] = useState("");
  const visible = lessons.filter(({ lesson }) => !subject || lesson.subject === subject).slice(0, 12);

  return (
    <section className="daily-section" aria-labelledby="daily-knowledge-heading">
      <h2 id="daily-knowledge-heading">Daily Knowledge</h2>
      {lessons.length === 0 ? (
        <p>No published Academy lessons are available here yet.</p>
      ) : (
        <div className="daily-toolbar">
          <Filter size={16} aria-hidden="true" />
          <label htmlFor="daily-subject">Topic</label>
          <select id="daily-subject" value={subject} onChange={(event) => setSubject(event.target.value)}>
            <option value="">All topics</option>
            {subjects.map((topic) => <option key={topic}>{topic}</option>)}
          </select>
        </div>
      )}
      {visible.length > 0 && <div className="daily-grid">
        {visible.map(({ courseId, lesson }) => (
          <article className="content-card daily-card" key={lesson.id}>
            <span className="page-eyebrow">{lesson.subject} · {lesson.level}</span>
            <h3>{lesson.title}</h3>
            <p>{lesson.originalContent}</p>
            <div className="daily-card-footer">
              <span>{lesson.estimatedMinutes} min · {lesson.exercises.length} exercises</span>
              <Link className="secondary-button" href={`/academy/${courseId}/${lesson.id}`}>
                Study <ChevronRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>}
    </section>
  );
}
