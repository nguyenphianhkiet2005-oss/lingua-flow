import Link from "next/link";
import { Search } from "lucide-react";
import CatMascot from "./components/CatMascot";

export default function Home() {
  return (
    <main className="landing-page">
      <nav className="landing-nav">
        <Link className="landing-brand" href="/">
          <span className="landing-brand-icon">LF</span>
          <span>LinguaFlow</span>
        </Link>
        <div className="landing-links">
          <a href="#features">Features</a>
          <a href="#how">How It Works</a>
          <a href="#languages">Languages</a>
          <Link href="/learn#vocabulary">AI Tutor</Link>
        </div>
        <div className="landing-search"><Search size={15}/><input aria-label="Search lessons" placeholder="Search lessons" /></div>
        <div className="landing-actions">
          <select className="landing-language" aria-label="Interface language" defaultValue="English"><option>English</option><option>Vietnamese</option><option>日本語</option></select>
          <Link href="/academy" className="primary-button">Explore Academy</Link>
        </div>
      </nav>
      <section className="landing-hero">
        <div className="hero-copy">
          <span className="hero-kicker">PUBLIC BETA · NO ACCOUNT NEEDED</span>
          <h1>Learn Languages Through the Videos You Love.</h1>
          <p>Explore bilingual subtitles, learn vocabulary in context, and try the AI Tutor. Open the learning workspace instantly—no account or email required.</p>
          <div className="hero-actions">
          <Link className="primary-button large" href="/academy">Start your learning path</Link>
            <a className="secondary-button large" href="#features">Explore Features</a>
          </div>
        </div>
        <div className="hero-preview">
          <CatMascot size="large" mood="learn" className="hero-mascot" />
          <div className="preview-window">
            <div className="preview-bar"><span /><span /><span /></div>
            <div className="preview-video">
              <div className="preview-play">▶</div>
              <div className="preview-subtitles">
                <strong>I never thought I would come this far.</strong>
                <span>Tôi chưa bao giờ nghĩ mình sẽ đi được xa đến thế này.</span>
              </div>
            </div>
            <div className="preview-panel">
              <small>AI LEARNING TUTOR</small>
              <strong>come this far</strong>
              <p>To reach a particular level of progress or achievement.</p>
              <Link href="/learn#vocabulary">Try a lesson</Link>
            </div>
          </div>
        </div>
      </section>
      <section className="landing-section journey-card" aria-label="Your learning journey">
        <div><span className="section-kicker">YOUR LEARNING COMPANION</span><h2>Make every small step count.</h2><p>Choose a level, build language confidence, and connect every idea to real subject understanding.</p><Link className="secondary-button" href="/dashboard">See your progress</Link></div>
        <CatMascot size="medium" mood="celebrate" />
      </section>
      <section className="landing-section" id="features">
        <span className="section-kicker">EVERYTHING YOU NEED</span>
        <h2>Turn any video into a learning experience.</h2>
        <div className="feature-grid">
          {[
            ["Bilingual Subtitles", "Read the original and translation together, perfectly synchronized."],
            ["AI Dictionary", "Understand words and expressions in their real context."],
            ["Smart Grammar", "Get clear explanations for difficult structures and phrases."],
            ["Sentence Replay", "Listen to individual sentences until you understand them."],
            ["Personal Vocabulary", "Save, organize, and review words from every video."],
            ["AI Learning Assistant", "Ask questions and receive personalized learning guidance."],
          ].map(([title, text]) => (
            <article className="feature-card" key={title}>
              <div className="feature-icon" />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="landing-section steps" id="how">
        <div><span>01</span><h3>Choose a video</h3><p>Start with content you already enjoy.</p></div>
        <div><span>02</span><h3>Enable subtitles</h3><p>Select your original and native languages.</p></div>
        <div><span>03</span><h3>Learn with AI</h3><p>Explore words, grammar, and expressions.</p></div>
        <div><span>04</span><h3>Review and improve</h3><p>Build lasting memory with spaced review.</p></div>
      </section>
      <section className="landing-section languages" id="languages">
        <span className="section-kicker">MULTILINGUAL BY DESIGN</span>
        <h2>Learn across 8 languages.</h2>
        <div className="language-grid">
          {["English", "Vietnamese", "Japanese", "Korean", "Chinese", "Spanish", "French", "German"].map((language) => (
            <div className="language-card" key={language}><strong>{language.slice(0, 2).toUpperCase()}</strong><span>{language}</span></div>
          ))}
        </div>
      </section>
      <section className="landing-section pricing" id="beta">
        <div className="price-card featured beta-card">
          <span className="popular">OPEN PUBLIC BETA</span>
          <h3>Try LinguaFlow</h3><div className="price">Free<span> during the beta</span></div>
          <ul><li>No account or email verification</li><li>Sample bilingual video lesson</li><li>AI Tutor access when available</li></ul>
          <Link className="primary-button" href="/learn">Start learning now</Link>
        </div>
      </section>
      <section className="landing-section faq-section" id="faq">
        <span className="section-kicker">QUESTIONS</span>
        <h2>Frequently asked questions.</h2>
        <div className="faq-list">
          <details><summary>How does LinguaFlow help me learn from videos?</summary><p>LinguaFlow pairs original and translated subtitles, lets you explore vocabulary in context, and gives you tools to review what you learn.</p></details>
          <details><summary>Which languages can I study?</summary><p>The prototype includes English, Vietnamese, Japanese, Korean, Chinese, Spanish, French, and German as language options.</p></details>
          <details><summary>Do I need an account to try LinguaFlow?</summary><p>No. The public beta is open without registration, login, or email verification. Your learning preferences stay in this browser.</p></details>
          <details><summary>Are AI explanations connected to a live AI service?</summary><p>The AI Tutor uses the OpenAI API when the service is configured. If it is unavailable, the app displays a clear message instead of pretending to generate an answer.</p></details>
        </div>
      </section>
      <footer className="landing-footer">
        <Link className="landing-brand" href="/"><span className="landing-brand-icon">LF</span><span>LinguaFlow</span></Link>
        <p>© 2026 LinguaFlow. Learn through the videos you love.</p>
      </footer>
    </main>
  );
}
