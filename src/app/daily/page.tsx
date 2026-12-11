import { CalendarDays, ShieldCheck } from "lucide-react";
import AppShell from "../components/AppShell";
import { getPublishedNews } from "../../lib/news/daily-news";
import DailyKnowledge from "./DailyKnowledge";

export default function DailyPage() {
  const news = getPublishedNews();

  return (
    <AppShell>
      <header className="page-header">
        <div>
          <span className="page-eyebrow">DAILY KNOWLEDGE · DAILY NEWS</span>
          <h1>One useful idea today.</h1>
          <p>Study English through sourced stories and Academy lessons.</p>
        </div>
        <CalendarDays size={30} />
      </header>
      <section className="academy-notice">
        <ShieldCheck size={20} />
        <div>
          <strong>Reviewed stories</strong>
          <p>Published stories include a source, event dates, and a human review.</p>
        </div>
      </section>
      <section className="daily-section" aria-labelledby="daily-news-heading">
        <h2 id="daily-news-heading">Daily News</h2>
        {news.length === 0 ? (
          <div className="daily-news-empty content-card">
            <p>No verified Daily News story is published yet.</p>
          </div>
        ) : news.map((story) => (
          <article className="daily-news-story content-card" key={story.id}>
            <span className="page-eyebrow">{story.subject} · <time dateTime={story.eventDate}>{story.eventDate}</time></span>
            <h3>{story.headline}</h3>
            <p>{story.context}</p>
            {Object.entries(story.englishByLevel).map(([level, passage]) => (
              <details key={level}>
                <summary>{level} English</summary>
                <p>{passage}</p>
              </details>
            ))}
            <p lang="vi">{story.vietnameseExplanation}</p>
            <h4>Vocabulary</h4>
            <dl>{story.vocabulary.map(({ term, meaning }) => (
              <div key={term}><dt>{term}</dt><dd lang="vi">{meaning}</dd></div>
            ))}</dl>
            <h4>Grammar</h4>
            <ul>{story.grammar.map((note) => <li key={note}>{note}</li>)}</ul>
            <h4>Why it matters</h4>
            <p>{story.whyItMatters}</p>
            <h4>Practice</h4>
            {story.quiz.map(({ question, answer }) => (
              <details key={question}><summary>{question}</summary><p>{answer}</p></details>
            ))}
            <p><a href={story.sourceUrl}>{story.sourceName}</a>{story.rights?.attributionText && <> · {story.rights.attributionText}</>}</p>
          </article>
        ))}
      </section>
      <DailyKnowledge />
    </AppShell>
  );
}
