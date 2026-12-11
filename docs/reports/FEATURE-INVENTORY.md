# LinguaFlow Feature Inventory

Updated: 2026-12-10

This inventory distinguishes source implementation from verified product behavior. `VERIFIED` is reserved for functionality covered by automated tests and the browser checks recorded in the project reports.

| Area | Status | Evidence / limitation |
|---|---|---|
| Guest local-first navigation | IMPLEMENTED | AppShell, local storage, and route tests exist. |
| Video learning and SRT/VTT parsing | IMPLEMENTED | Existing subtitle/media tests pass; live YouTube behavior remains environment-dependent. |
| Vocabulary and spaced review | IMPLEMENTED | Existing local storage and scheduling tests pass. |
| Browser extension caption bridge | IMPLEMENTED | Manifest/content/background/offscreen code and fixture tests pass; live Chrome verification is not claimed here. |
| Academy catalog | IMPLEMENTED | General English A0-A2 and specialist draft courses are available in local preview. |
| Content publication gate | IMPLEMENTED | `validateLessonForPublication` rejects missing rights, sources, reviewer approval, and AI clearance. |
| Maintainer review workflow | IMPLEMENTED | `/content-review` records local decisions and blocks approval while the gate fails. It does not publish remotely. |
| Dual Mastery scoring | IMPLEMENTED | Language and subject answer evidence are calculated separately. |
| Personal Teacher | IMPLEMENTED | Profile and deterministic recommendations persist locally; diagnostic certification is not claimed. |
| Daily News | BLOCKED | Draft queue and empty state exist; no verified approved news story is shipped. |
| PWA/offline service worker | IMPLEMENTED | Production-only same-origin shell cache and manifest are shipped; offline lesson/media coverage is not claimed. |
| Cloud sync | DEFERRED | Consent-aware preview exists; production sync, RLS, conflict resolution, and cost review are required. |
| Premium UI/UX audit | IN_PROGRESS | Shared tokens and responsive Academy/Teacher/Daily styling exist; full cross-route visual audit remains outstanding. |

No feature in this table should be interpreted as a claim of published educational content or universal language/AI capability.
