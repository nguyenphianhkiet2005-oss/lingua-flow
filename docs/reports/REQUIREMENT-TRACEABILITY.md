# Requirement traceability

Updated 2026-12-10 after audit remediation. `VERIFIED` means automated evidence exists; browser evidence is listed separately and is not inferred from unit tests.

| ID | Requirement | Implementation | Test evidence | Browser evidence | Status | Remaining work |
|---|---|---|---|---|---|---|
| P0-SW | Explicit, privacy-safe PWA cache | `public/sw.js`, `public/sw-policy.js` | `tests/content-foundation.test.ts`: allowlist, production-only registration, no user data | Production dashboard rendered; service worker active and shell cache inspected; integrated offline navigation returned `ERR_INTERNET_DISCONNECTED` | IMPLEMENTED / offline blocker | Reproduce with installed Chrome/Edge PWA or investigate browser automation service-worker offline semantics |
| P0-REV | Non-circular human content review | `src/lib/content/review-workflow.ts`, `src/app/content-review/page.tsx` | Approval, blocked approval, reject/withdraw, stale transition tests | Content Review reject/reset exercised | VERIFIED locally | Real authorization must be supplied by a deployment identity; local reviewer label is not authorization |
| P1-DIAG | Evidence-based A0-C2 placement | `src/lib/learning/diagnostic.ts`, `src/app/teacher/page.tsx` | Stratified bank, untested learner, guided skill limitations tests | Teacher route rendered and local result flow exercised previously | IMPLEMENTED / limited | Add controlled listening fixture and reviewed writing/speaking rubrics |
| P1-NEWS | Review-gated Daily News intake | `src/lib/news/daily-news.ts`, `src/app/daily/page.tsx` | Incomplete draft rejected; published feed remains empty | Daily empty/editorial state rendered previously | IMPLEMENTED / no published content | Obtain rights-cleared sources and human review; do not auto-publish |
| M1-M7 | Master product milestones | `docs/MASTER-PRODUCT-SPECIFICATION.md`, `docs/MASTER-DEVELOPMENT-STATUS.md` | Existing feature tests and reports | Route evidence is partial and explicitly bounded | PARTIAL | Academy depth, Dual Mastery, Personal Teacher, Daily News editorial operations, release audit and full UI/UX evidence remain |
