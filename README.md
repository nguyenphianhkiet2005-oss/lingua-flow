# LinguaFlow

**Authoritative product specification:** [docs/MASTER-PRODUCT-SPECIFICATION.md](docs/MASTER-PRODUCT-SPECIFICATION.md). Older video-learning documents are retained as implementation references.

LinguaFlow is a free, ad-free, privacy-first multilingual learning platform prototype. Its long-term direction combines language mastery with subject mastery.

> Learn any language through the videos you love.

The prototype demonstrates the learning loop: **Watch → Understand → Learn → Remember → Improve**.

## Run locally

Requirements: Node.js 20.9 or later.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Product routes

- `/` — Product landing page, features, language support, pricing, and FAQ
- `/dashboard` — Learning overview, goals, recommendations, and weekly progress
- `/learn` — Demo video workspace, synchronized sample bilingual subtitles, transcript, and sample dictionary
- `/vocabulary` — Search, filter, add, pronounce, mark learned, and delete saved words
- `/review` — Flip vocabulary flashcards and rate recall
- `/history` — Learning sessions and activity summary
- `/settings` — Profile, language, subtitle, playback, theme, and reminder preferences

## Foundation status and limitations

- Vocabulary, learning history, and preferences are stored in browser `localStorage`.
- The sample lesson is an original visual placeholder, not a playable third-party video.
- Captions and dictionary explanations are clearly identified sample content. Local translation/transcription are optional and require explicit model consent; no payment processing or mandatory external AI service is connected.
- Language preferences support English, Vietnamese, Japanese, Korean, Chinese, Spanish, French, and German. The current sample captions are English → Vietnamese; changing preferences does not translate the demo transcript.
- Data stays in the current browser and is not synced between devices.

## Additional product routes

- `/academy` — Draft-gated General English and professional learning catalog
- `/academy/[courseId]` — Course overview and lesson list
- `/academy/[courseId]/[lessonId]` — Dual Mastery lesson workspace
- `/daily` — Source-aware Daily News draft queue; no unreviewed story is published
- `/teacher` — Local learner profile and deterministic recommendations

## Public beta

The public beta is open without signup, login, email verification, or Supabase configuration. The landing page and learning app routes are publicly accessible in development and production. User data is stored only in this browser using `localStorage`; it is not synced to an account. Existing authentication pages and server utilities are retained for possible future use but are not required to access the beta.

## Optional AI Tutor setup

The default product remains usable without an external key. The server-side AI Tutor integration is optional development scaffolding and is not required for the local-first learning workflow.

1. Copy `.env.example` to `.env.local`.
2. Set `OPENAI_API_KEY` to your OpenAI API key locally. It is read only by the server-side route handler; never name it `NEXT_PUBLIC_OPENAI_API_KEY`.
3. Optionally set `OPENAI_MODEL` to a model available to your API account. The default is `gpt-4.1-mini`.
4. Restart `npm run dev`, open `/learn`, choose a sentence in the Transcript tab, then try Translate, Explain, Vocabulary, Grammar, or Practice.

The AI Tutor calls OpenAI's Responses API through `/api/ai-tutor`. Requests and responses are structured, and the API does not store Responses (`store: false`). Requests are size-checked and limited per client address to 12 per minute and 60 per hour; same-origin requests are required when an `Origin` header is supplied. The in-memory limits are per application instance and are a basic beta safeguard, not a substitute for a shared distributed limiter for high-traffic deployment. Without an OpenAI key the app reports a configuration message rather than returning demo-generated AI content. AI-generated vocabulary can be saved to the existing browser localStorage vocabulary list.

Supabase authentication configuration is not required for the public beta. No database or migration is needed for this AI Tutor MVP.

## Open-source audit status

The repository is public. The local audit branch is prepared as one clean commit ahead of `origin/main`; the historical generated Transformers.js bundle that triggered GitHub Push Protection was removed from local history. Run `npm run build:extension` to reproduce the ignored extension runtime from the pinned dependency. The latest local audit details are in [PROJECT-AUDIT.md](PROJECT-AUDIT.md).

Do not commit `.env` files, model weights, user data, tokens, or private keys. The default application does not require an external AI key or paid service; the optional AI Tutor route is development scaffolding and must be configured only with a secret stored locally.

## Quality checks

Additional local-first product routes include `/academy`, `/daily`, and `/teacher`.

```bash
npm test
npm run lint
npx tsc --noEmit --incremental false
npm run build
```
