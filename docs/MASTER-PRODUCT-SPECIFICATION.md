# LinguaFlow Master Product Specification

**Status:** Authoritative product direction
**Scope:** Open-source, free, local-first Dual Mastery platform
**Updated:** 2026-12-10

## 1. Product direction

LinguaFlow helps people learn a language through meaningful subject knowledge. Every substantial lesson separates two outcomes:

- **Language Mastery:** vocabulary, grammar, reading, listening, speaking, and writing evidence.
- **Subject Mastery:** understanding, explaining, and applying the subject concept.

The product is free, ad-free, privacy-first, and usable without an account. No paid AI API, payment system, artificial daily cap, mandatory external key, or automatic purchase is part of this direction.

## 2. Non-negotiable principles

1. Local-first storage and explicit consent before any future sync.
2. Original or properly licensed learning content only.
3. Unreviewed content is never presented as published.
4. Scores describe observed exercise evidence, not fabricated mastery percentages.
5. Optional local AI may improve learning, but the core product remains usable without it.
6. Existing video learning, subtitles, vocabulary, review, guest access, and approved visual design remain supported.
7. Mobile, tablet, and desktop layouts must remain usable.
8. Vietnamese and English are initial product languages; unsupported capabilities must be stated honestly.

## 2.1 Learning systems and levels

The learner experience is organized into four connected systems:

- **General English:** A0–C2 progression for learners who are starting from zero or building advanced confidence.
- **Professional English:** B1–C2 career, academic, and specialist communication.
- **World Knowledge:** subject learning through English across technology, cybersecurity, AI, business, finance, healthcare, science, history, law, engineering, psychology, culture, and related fields.
- **Daily News:** source-aware editorial learning with event date, update date, level-specific English, Vietnamese explanation, vocabulary, grammar, Dual Mastery quiz, and Why Does It Matter.

Every available lesson declares a CEFR level. Content for an unbuilt area is labeled **Coming Soon** rather than represented as a fake course. Daily News drafts require source/rights/date verification and human approval before publication.

## 3. Seven-phase delivery model

### Phase 1 — Foundation

Content types and JSON Schema, Content Passport, deterministic Copyright Guard, open-source policy, security baseline, and a small Dual Mastery prototype.

### Phase 2 — Academy

Course, unit, lesson, exercise, language objective, subject objective, local catalog, level-aware lesson workspace, separate answer-derived scores, and local progress.

### Phase 3 — Learning paths and motivation

Goal-aware paths, daily learning surface, review integration, streaks, milestones, and lightweight gamification derived from real activity.

### Phase 4 — Trusted content and curriculum

Source registry, rights metadata, reviewer workflow, publication gate, and a 30-lesson draft curriculum across Technology, Business, and Science.

### Phase 5 — Daily Knowledge

Small, factual, source-aware daily lessons with language and subject objectives. Draft content remains visibly unpublished until review.

### Phase 6 — Personal Teacher

Local learner profile including level, occupation, interests, goal, subject, and available time; adaptive recommendations from observed evidence; and a transparent weekly plan. No unsupported diagnosis or fabricated mastery.

### Phase 7 — Integration and release readiness

Regression coverage, privacy/security/copyright audits, export/import, static-deployment guidance, contributor onboarding, performance review, and an optional sync boundary. Cloud sync stays disabled until it has explicit privacy, RLS, conflict, deletion, and cost review.

## 4. Current implementation boundary

The Academy, Founder Preview, Daily Knowledge, Personal Teacher, content registry, publication gate, local progress repository, and sync preview are implemented as local-first foundations. The current 57-record set is draft content and intentionally does not appear in a published catalog. Maintainer review UI, full adaptive scheduling, verified external source curation, and cloud sync are not claimed complete. Founder Preview is a local study path and does not approve content. Direct preview lesson routes are protected by the Next.js 16 `proxy` boundary on non-local hosts and resolve lessons only through their catalog course relationship.

The existing [LINGUAFLOW-TECHNICAL-SPECIFICATION.md](./LINGUAFLOW-TECHNICAL-SPECIFICATION.md) and [DEVELOPMENT-ROADMAP.md](./DEVELOPMENT-ROADMAP.md) are legacy references for the earlier video-learning roadmap. They remain in the repository for historical and implementation context.

## 5. Acceptance boundary

A feature is complete only when its user-facing behavior, persistence behavior, error states, automated checks, and documentation are verified. A draft lesson is not published merely because it is present in source code. A local score is not a claim of overall learner mastery.
