# Development roadmap

> **Legacy reference.** The authoritative product direction is [MASTER-PRODUCT-SPECIFICATION.md](./MASTER-PRODUCT-SPECIFICATION.md); this file records historical implementation notes.

## Phase 1 — Foundation (implemented locally)

- Establish content types/schema, Content Passport, Copyright Guard, and Dual Mastery prototype.
- Preserve the existing local-first video-learning product.
- Document security, licensing, static deployment, and contribution boundaries.

## Phase 2–6 — Local-first learning foundation (implemented incrementally)

- Existing IndexedDB migration, media persistence, subtitle reliability, structured six-tool analysis, local AI packs, progress, review, and export/import remain the active foundation.
- This milestone adds a reviewed content registry, local learner-progress repository, and Dual Mastery evidence assessment without changing existing user data or UI routes.

## Phase 7 — Optional sync boundary (implemented, cloud disabled)

- Added consent-aware progress preview/merge functions. They never upload data and never contact Supabase by themselves.
- Actual cloud sync remains opt-in future work pending RLS, deletion, conflict, privacy, and cost verification.

## Next phases

1. Add a reviewed content registry UI/CLI without publishing drafts.
2. Integrate Dual Mastery attempts into existing progress/review UX.
3. Add accessibility and responsive checks for the lesson prototype.
4. Improve trusted-source metadata and export/import compatibility.
5. Evaluate optional local AI workers only after model size/performance review.
6. Consider actual sync only after privacy, RLS, deletion, and cost controls are verified.

No phase authorizes paid APIs, advertising, billing, bulk scraping, or public deployment without separate approval.
