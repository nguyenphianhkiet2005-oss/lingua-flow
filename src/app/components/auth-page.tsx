import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";

type AuthPageProps = {
  eyebrow: string;
  title: string;
  description: string;
  footerText: string;
  footerHref: string;
  footerLabel: string;
  children: ReactNode;
};

export default function AuthPage({
  eyebrow,
  title,
  description,
  footerText,
  footerHref,
  footerLabel,
  children,
}: AuthPageProps) {
  return (
    <main className="auth-page">
      <header className="auth-nav">
        <Link className="auth-brand" href="/" aria-label="LinguaFlow home">
          <span><Sparkles size={18} /></span> LinguaFlow
        </Link>
        <Link className="auth-back-link" href="/">
          <ArrowLeft size={15} /> Back to home
        </Link>
      </header>
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-card-heading">
          <span className="auth-eyebrow">{eyebrow}</span>
          <h1 id="auth-title">{title}</h1>
          <p>{description}</p>
        </div>
        {children}
        <p className="auth-footer-link">
          {footerText} <Link href={footerHref}>{footerLabel}</Link>
        </p>
      </section>
      <footer className="auth-footnote">Learn through the videos you love.</footer>
    </main>
  );
}
