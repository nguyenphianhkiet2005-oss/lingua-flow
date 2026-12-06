# LinguaFlow

LinguaFlow is a multilingual video-based language-learning SaaS frontend prototype.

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

## Prototype behavior and limitations

- Vocabulary, learning history, and preferences are stored in browser `localStorage`.
- The sample lesson is an original visual placeholder, not a playable third-party video.
- Captions and dictionary explanations are clearly identified sample content. No AI provider, transcript service, authentication, payment processing, or backend is connected.
- Language preferences support English, Vietnamese, Japanese, Korean, Chinese, Spanish, French, and German. The current sample captions are English → Vietnamese; changing preferences does not translate the demo transcript.
- Data stays in the current browser and is not synced between devices.

## Quality checks

```bash
npm run lint
npm run build
```
