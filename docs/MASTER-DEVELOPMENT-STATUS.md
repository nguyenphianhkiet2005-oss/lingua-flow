# Master Development Status

**Updated:** 2026-12-10
**Authoritative tracker:** paired with [MASTER-PRODUCT-SPECIFICATION.md](./MASTER-PRODUCT-SPECIFICATION.md)

## Milestone status

| Phase | Status | Evidence / boundary |
|---|---|---|
| 1 Foundation | Implemented locally | Types, JSON Schema, Content Passport, Copyright Guard, Dual Mastery prototype, open-source/security docs, and tests exist. |
| 2 Academy | Implemented locally | `/academy`, course and lesson routes, 30 draft lessons, language/subject exercise groups, separate answer-derived scores, local progress. |
| 3 Learning paths | Foundation implemented | `/teacher` creates a deterministic local weekly plan and `/daily` exposes real draft lessons; review/streak integration still needs a dedicated product pass. |
| 4 Trusted content | Implemented locally | Registry and publication gate require review, source, rights, attribution, and approval; `/content-review` records local maintainer decisions and blocks unsafe approval. |
| 5 Daily Knowledge | Prototype implemented | `/daily` is explicit about draft status; a complete source/rights/date/level/bilingual/quiz publication validator now prevents incomplete news from appearing as published. Source curation and published feed remain incomplete. |
| 6 Personal Teacher | Implemented locally | Local profile, optional three-question diagnostic, observed-level result, and evidence-limited recommendations; no CEFR certification claim. |
| 7 Integration/release | Partial | Progress repository, consent-aware sync preview, reports, static guidance, and a production-only same-origin PWA shell cache exist; cloud sync and full offline lesson/media coverage remain unverified. |

## Curriculum and UI/UX update

- General English A0–A2: **implemented as nine original draft lessons** across A0, A1, and A2 units.
- Professional English, World Knowledge, and Daily News: **system metadata and review-gated surfaces implemented**; only the existing specialist courses are currently available.
- Specialist areas: **15 explicit Coming Soon labels**; no empty placeholder course is linked as available.
- Personal Teacher: **level, occupation, interests, goal, subject, daily minutes, and optional diagnostic answers** are locally persisted and used for transparent filtering; the diagnostic reports limited-confidence observed evidence only.
- Maintainer review: **local review queue, gate error display, reviewer notes, reject/withdraw decisions, and approval blocking** are implemented without publishing unverified content.
- Design system: **documented and extended** with system cards, CEFR chips, editorial empty state, and reduced-motion rules.
- Browser UI evidence: Academy and Teacher rendered after the production restart; Academy had 0 horizontal overflow at 360, 390, 768, 1024, and 1440 viewport widths; theme toggle and keyboard focus were exercised. Full cross-route screenshot capture remains pending.

## Verification record

The final command results are recorded in [reports/TEST-REPORT.md](./reports/TEST-REPORT.md). Browser verification is limited to the routes and viewport states actually exercised in the current session; no live YouTube claim is made without evidence.

## Next safe implementation task

Build a maintainer-only content review surface backed by the existing deterministic publication gate, then add focused progress/review integration tests. Keep draft lessons unpublished until that workflow is reviewed.
