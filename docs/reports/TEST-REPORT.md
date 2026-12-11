# Test Report

This file records commands actually run for the current milestone. Results must be updated after each final verification run; an omitted result is not a pass claim.

## Required checks

- `npm.cmd test` — **passed**, 41 tests passed, 0 failed.
- `npm.cmd run lint` — **passed**, 0 errors and 0 warnings.
- `npx.cmd tsc --noEmit --incremental false` — **passed**.
- `npm.cmd run build` — **passed**, Next.js 16.5.0 production build generated all routes.
- `git diff --check` — **passed**; only LF/CRLF conversion warnings were emitted by Git.

## Test scope

The content foundation suite covers schema shape, publication rejection/approval, Dual Mastery scoring, registry filtering, and consent-aware progress sync. Academy browser flows and responsive states must be reported only after they are exercised.

## Browser smoke verification

- Production server was started on `http://localhost:3000` after the final build.
- `/academy` rendered three course cards and the explicit draft notice.
- `/academy/technology-cybersecurity` rendered ten lesson links.
- `/academy/technology-cybersecurity/draft-computer-systems` rendered the passage and both exercise groups; submitting produced separate `0%` Language Score and `0%` Subject Score from unanswered exercises.
- Reloading the lesson preserved the locally stored completion and evidence scores.
- `/daily` rendered topic filtering and draft lesson links; `/teacher` rendered the local profile and seven-day plan.
- Browser output showed no route error or horizontal-overflow signal in the exercised default viewport. Mobile/responsive screenshots were not claimed in this milestone.

## Curriculum and UI verification

- The content suite now includes General English A0–A2 and unverified-news publication-gate assertions: **43 passed, 0 failed**.
- Production build includes `/academy`, `/daily`, and `/teacher` after the curriculum expansion.
- The full 360/390/768/1024/1440 light/dark, keyboard, and screenshot matrix has not been claimed as complete; only the browser routes exercised in this session are evidence.
