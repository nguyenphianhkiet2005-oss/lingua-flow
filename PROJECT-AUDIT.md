# LinguaFlow Independent Technical Audit Package

**Audit snapshot:** 2026-12-10
**Repository:** `D:\LinguaFlow`
**Branch:** `main`
**HEAD:** `aad0506 chore: prepare source for independent audit`
**Package policy:** source-only audit; no automatic push or deployment

## 1. Package scope and exclusions

This archive includes the current working tree, including uncommitted source changes. It excludes `.git`, `node_modules`, `.next`, build/cache directories, model weights/caches, `.env` files, credentials, tokens, private keys, and user-learning data. `.env.example` is included because it contains placeholders only.

The archive is intended for independent technical review, not as a runnable production bundle. Install dependencies locally using the lockfile after extraction.

## 2. Repository structure

- `src/app/` — Next.js App Router pages, layouts, UI components, hooks, API route, and auth routes.
- `src/lib/` — content contracts and publication gate, Academy catalog/content engine, local AI, subtitle/media logic, scheduling, metrics, storage, auth, and Supabase scaffolding.
- `browser-extension/` — Manifest V3 caption bridge, popup, service worker, isolated YouTube learning panel, and tests/fixtures.
- `tests/` — Node test suite covering subtitles, media sources, data transfer, scheduling, metrics, local tutor, packs, extension runtime, and content foundation.
- `docs/` — technical specifications, product specification, design system, policies, schemas, progress, audits, and reports.
- `public/` — static public assets.
- `scripts/` — translation/transcription benchmark scripts.
- `supabase/` — existing optional database/auth material.

## 3. Routes found in source

`/`, `/academy`, `/academy/[courseId]`, `/academy/[courseId]/[lessonId]`, `/daily`, `/dashboard`, `/forgot-password`, `/history`, `/learn`, `/learn/[lessonId]`, `/login`, `/reset-password`, `/review`, `/settings`, `/signup`, `/teacher`, `/vocabulary`, `/api/ai-tutor`.

## 4. Functionality evidenced by source/tests

- Guest-first navigation and local browser persistence.
- Existing video learning with local video/SRT/VTT import, subtitle parsing, synchronization, sentence selection, vocabulary/sentence saving, review scheduling, export/import, and YouTube URL validation.
- Local translation/transcription packs with explicit consent and model metadata; model weights are not part of this archive.
- Manifest V3 extension caption state, duplicate suppression, panel activation/cleanup, bridge validation, and local-translation handoff are covered by fixture/unit tests. Live YouTube caption availability is environment-dependent and not claimed here.
- Academy route, course/lesson workspace, original draft content, separate language/subject exercises, answer-derived scores, and local progress.
- General English draft content from A0 through C2, a deterministic content-generation engine, professional Finance/Healthcare draft curricula, and existing Technology/Business/Science curricula.
- Four learning systems: General English, Professional English, World Knowledge, Daily News.
- Daily News source-aware draft queue and publication status; no unverified story is shown as published.
- Personal Teacher local profile fields and deterministic recommendations.
- Deterministic adaptive-memory and gamification libraries exist in the current uncommitted working tree but are not yet wired into every UI surface.
- Copyright Guard rejects incomplete rights metadata, unreviewed content, and AI-generated suggestions as legal clearance.

## 5. Features incomplete or not verified

- Full adaptive review UI, learning memory persistence, XP/streak/achievement dashboard, skill tree, and weekly challenge surfaces are not fully integrated into the product UI.
- Daily News live source ingestion/search, automatic draft creation from permitted providers, maintainer review UI, update/archive workflow, and approved published stories are incomplete.
- PWA/offline service worker is not yet present in this snapshot.
- Full responsive/accessibility audit across every route, screen-reader testing, and all requested light/dark screenshots were not completed.
- Live YouTube playback/caption acquisition remains limited by the integrated browser codec/session and platform restrictions; no transcript is fabricated.
- Supabase cloud sync/auth end-to-end and production RLS verification are not claimed.

## 6. Curriculum inventory

### Available draft courses

- General English A0–A2: 9 explicit lessons currently visible in units A0, A1, A2.
- Technology and Cybersecurity: 10 draft lessons.
- Business Foundations: 10 draft lessons.
- Science Discovery: 10 draft lessons.
- Finance English: 2 draft lessons.
- Healthcare English: 2 draft lessons.

### General English expansion

The current catalog contains explicit General English lessons at A0, A1, A2, B1, B2, C1, and C2. The reusable `content-engine.ts` can deterministically generate review-gated lessons from editorial seeds across all CEFR levels; generated records are not automatically published.

### Planned/Coming Soon subject areas

IT, Cybersecurity, AI, Business, Finance, Healthcare, Science, History, Law, Engineering, Travel, Academic English, Psychology, Culture, Daily Life, and Career Development are represented in the curriculum metadata. Only courses with real lesson records are available to open.

### Exercise inventory

Each generated draft lesson currently has 8 exercises: 4 language exercises and 4 subject exercises, including short answer, multiple choice, true/false, explanation feedback, and separate score domains.

## 7. Content approval counts

The Academy seed catalog is marked `pending_review`. No Academy lesson is approved for publication in the current source snapshot. Daily News has one editorial queue draft with no source URL and `pending_review` status. Therefore:

- Approved published Academy lessons: **0**
- Unapproved/pending Academy lessons: **at least 43 explicit catalog lessons** (plus potential generated expansion records)
- Approved published Daily News stories: **0**
- Pending Daily News drafts: **1 queue record**

## 8. Why a user may not see lessons

The current product intentionally separates draft curriculum from published content. The registry/publication gate excludes lessons without source, rights, attribution, reviewer, and approval metadata. The Academy preview routes can show local drafts, but a published catalog remains empty until a maintainer approves content. Daily News is empty by design because no permitted, verified story has been approved.

## 9. Start and verification

From the extracted repository:

```powershell
npm.cmd install
npm.cmd run build
npm.cmd start -- -p 3000
```

Open `http://localhost:3000`. Development uses `npm.cmd run dev -- -p 3000`. Only port 3000 is in scope.

Snapshot command results before packaging:

- `npm.cmd test`: **43 passed, 0 failed**.
- `npm.cmd run lint`: **pass after fixing one prefer-const error in an uncommitted audit-era library**.
- `npx.cmd tsc --noEmit --incremental false`: **pass**.
- `npm.cmd run build`: **pass**.
- `git diff --check`: **pass**.

## 10. Architecture

Frontend is Next.js App Router + React + TypeScript + Tailwind/Turbopack CSS. Shared UI is in `src/app/components`, global tokens/styles in `src/app/globals.css`, and route pages in `src/app/**/page.tsx`.

The backend surface is minimal: Next route handlers for optional AI Tutor/auth scaffolding, browser-local storage/local IndexedDB for learning data, and optional Supabase scaffolding. Core Academy/content logic is deterministic and local-first.

AI uses optional local Transformers/ONNX translation and transcription packs with explicit consent. Optional server AI scaffolding exists but is not required for the core learning loop. No paid API was called during this audit.

## 11. Sources and copyright

Academy seed passages are original drafts marked pending review. Daily News has no published story. The Content Passport and Copyright Guard require documented source/rights/attribution and human review; AI suggestions cannot constitute legal clearance. No copyrighted video/audio was downloaded by this audit.

## 12. Browser and terminal issues

At the start of the audit, no process was listening on port 3000, so `localhost:3000` was unavailable. The production build completed successfully; the production server was then started on port 3000 and the Academy route opened successfully in the browser. The current listener is retained for the founder.

Known non-fatal test warning: Node reports `MODULE_TYPELESS_PACKAGE_JSON` for TypeScript test files because the package does not declare `type: module`. No test failed from this warning.

## 13. GitHub Push Protection

The local branch is being prepared as one clean commit ahead of `origin/main`. The historical bundled `browser-extension/translation-runtime.js` that triggered GitHub Push Protection was removed from the rewritten local history. The extension now regenerates that file from the pinned `@huggingface/transformers` 4.3.2 package using `npm run build:extension`; the generated file is ignored and is not distributed in Git. Local secret scans found no actual credential value in the working tree or reachable history. The detector was not bypassed and the remote history was not rewritten.

## 14. UI/UX issues for auditor review

- Several routes still need a complete premium visual pass, especially Home, Explore/Discover equivalents, Profile, Settings, and the existing video workspace.
- Full light/dark and desktop/tablet/mobile verification across all routes is incomplete.
- Screenshot capture through the integrated browser previously failed because the tool rejected its image output; no fabricated screenshots are included.
- The Academy/Daily/Teacher additions have responsive token-based styling, but should be reviewed visually by an independent auditor before release.

## 15. Current working-tree note

This report is committed with the audit-preparation changes. The current working tree is clean. The auditor should compare the remote branch with local commit `aad0506` after the Push Protection issue is resolved through an approved security process.
