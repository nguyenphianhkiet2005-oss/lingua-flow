# LinguaFlow system architecture

## Boundaries

The existing Next.js App Router remains the application shell. Existing video, subtitle, local translation, IndexedDB, review, and extension modules are reused.

| Module | Responsibility | Default boundary |
| --- | --- | --- |
| Learning Path | Course/unit/lesson ordering | Static TypeScript content and local progress |
| Dual Mastery Engine | Separate language and subject evidence | Pure functions in `src/lib/content/dual-mastery.ts` |
| Lesson Engine | Lesson metadata, transcript, objectives | Existing local lesson runtime plus content types |
| Exercise Engine | Prompt, answer, explanation, attempt | Lesson exercises and local assessment |
| Adaptive Review | Due dates and review events | Existing scheduler and review stores |
| Personal Learning Profile | Preferences and learner data | Existing localStorage/IndexedDB |
| Daily Knowledge | Curated short subject lessons | Content Passport-gated catalog |
| Trusted Source Registry | Source and license references | Content metadata, not web scraping |
| Content Passport | Rights, attribution, review state | Required before publication |
| Copyright Guard | Deterministic publication gate | Pure validation, no legal claim |
| Content Contribution | Draft/review workflow | Local repository contributions first |
| Optional Local AI | Translation, transcription, analysis | Explicit consent and capability states |

There are no new microservices or required cloud APIs in Phase 1. Supabase remains optional scaffolding, and the production app can run as a static/client-first deployment only after server-dependent routes and auth are excluded or separately hosted.

## Data flow

`draft lesson -> source/license metadata -> maintainer review -> Copyright Guard -> published catalog -> learner response -> local progress/evidence -> Adaptive Review`.

Unapproved drafts never enter the published catalog. Video captions and user media remain separate from authored educational content.
