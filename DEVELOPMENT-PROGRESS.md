# LinguaFlow development progress

Updated: 2026-12-09

## Implemented and verified

- Guest entry and the main learning, vocabulary, review, history, dashboard, and settings routes are available without authentication.
- The learning screen exposes six tools: Translate, Explain, Vocabulary, Grammar, Sentence Structure, and Expression.
- AI Tutor defaults to a deterministic local provider. It makes no external AI request and labels unavailable language-specific output honestly. The remote API route is opt-in and budget-gated.
- Local subtitle parsing supports SRT and VTT, including multiline text, Unicode, overlaps, malformed timestamps, and VTT timestamps without an hour component.
- Local video and subtitle import controls, cue display, cue seeking, and browser video playback wiring are implemented; actual playback depends on a usable local media file and browser permissions.
- Persistence retains localStorage compatibility while adding IndexedDB schema/helpers and migration journaling for the core records.
- Sample vocabulary/history records are marked and excluded from user dashboard totals. Dashboard and history metrics derive from recorded sessions, saved vocabulary, and dated activity.
- Review events, session timestamps, streak calculation, settings language roles, and versioned JSON export/import are implemented.
- The test script targets the explicit Node test file to avoid the previous directory-discovery hang.

## Verification completed in this checkout

- `npm.cmd run lint` — passed.
- `npx.cmd tsc --noEmit --incremental false` — passed.
- `npm.cmd run build` — passed with Next.js 16.5.0.
- `npm.cmd test` — passed: 6 tests, 6 passed, 0 failed.
- `git diff --check` — no whitespace errors; Git emitted only LF/CRLF conversion warnings.
- Browser smoke verification confirmed guest `/learn` access, the six tools, local deterministic AI messaging, and the media import UI. File chooser playback, cloud authentication, and live external YouTube playback were not fully verifiable in this environment.

## Partially implemented or not verified

- The default lesson catalog remains sample content; this task did not redesign or add lesson features.
- Actual SRT/VTT file chooser import and actual local video playback require user-provided media files and were not fully exercised in the browser session. Parser behavior is covered by the passing unit tests.
- Cloud sync, authentication end-to-end behavior, and Supabase production/RLS verification remain unverified and were not changed.
- Automated browser coverage and two-user Supabase RLS tests are not present.

## Next step

Provide a safe local media fixture or test account if end-to-end file playback, authenticated sync, or production-like Supabase verification is required. No further feature work is included in this stabilization task.
