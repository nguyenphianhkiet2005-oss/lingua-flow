import Link from "next/link";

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
          <a href="#pricing">Pricing</a>
        </div>
        <div className="landing-actions">
          <a href="/dashboard" className="text-link">Sign In</a>
          <a href="/dashboard" className="primary-button">Get Started</a>
        </div>
      </nav>
      <section className="landing-hero">
        <div className="hero-copy">
          <span className="hero-kicker">AI-POWERED LANGUAGE LEARNING</span>
          <h1>Learn Languages Through the Videos You Love.</h1>
          <p>Turn YouTube videos and online content into personalized language-learning experiences with bilingual subtitles and AI guidance.</p>
          <div className="hero-actions">
            <a className="primary-button large" href="/learn">Start Learning for Free</a>
            <a className="secondary-button large" href="#features">Explore Features</a>
          </div>
        </div>
        <div className="hero-preview">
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
              <small>AI DICTIONARY</small>
              <strong>come this far</strong>
              <p>To reach a particular level of progress or achievement.</p>
              <button>Save word</button>
            </div>
          </div>
        </div>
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
      <section className="landing-section pricing" id="pricing">
        <div className="price-card">
          <h3>Free</h3><div className="price">$0<span>/month</span></div>
          <ul><li>Basic bilingual subtitles</li><li>Limited AI explanations</li><li>Basic vocabulary storage</li></ul>
        </div>
        <div className="price-card featured">
          <span className="popular">MOST POPULAR</span>
          <h3>Pro</h3><div className="price">$9.99<span>/month</span></div>
          <ul><li>Advanced AI learning</li><li>Higher usage limits</li><li>Learning analytics</li></ul>
        </div>
      </section>
      <section className="landing-section faq-section" id="faq">
        <span className="section-kicker">QUESTIONS</span>
        <h2>Frequently asked questions.</h2>
        <div className="faq-list">
          <details><summary>How does LinguaFlow help me learn from videos?</summary><p>LinguaFlow pairs original and translated subtitles, lets you explore vocabulary in context, and gives you tools to review what you learn.</p></details>
          <details><summary>Which languages can I study?</summary><p>The prototype includes English, Vietnamese, Japanese, Korean, Chinese, Spanish, French, and German as language options.</p></details>
          <details><summary>Are AI explanations connected to a live AI service?</summary><p>Not yet. Explanations in this prototype use sample content; no AI provider or paid service is connected.</p></details>
        </div>
      </section>
      <footer className="landing-footer">
        <Link className="landing-brand" href="/"><span className="landing-brand-icon">LF</span><span>LinguaFlow</span></Link>
        <p>© 2026 LinguaFlow. Learn through the videos you love.</p>
      </footer>
    </main>
  );
}
