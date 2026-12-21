# Portable transcript backup — candidate (2026-12-21)

Base: d2e5ed9b8d6b6e0efcfae24eea87e2d78db04b69. This branch is not a deployment.

- Codec, optional version-1 export section, IndexedDB add-only transcript restore, and Settings export/import integrated. Five isolated Node checks passed before UI changes. Candidate Chromium fixture and standard free public-repository Actions verification added.
- Read installed Next 16.5.0 Client Components docs before UI edit. Media files, derived model cache and other runtime data are intentionally excluded. Import preserves existing lesson IDs and orphan runtime IDs, but existing saved study data replacement remains explicitly confirmed.
- Next run: inspect candidate Actions jobs and review errors, fix failures. Verify local-media restore and storage failure/partial restore, accessible file control, actual source variants and responsive behavior; expand Chromium checks as needed. Do not merge until checks pass. Update authoritative docs with actual results, omit temporary workflow and WIP note from the final commit, use non-force expected-SHA update to main, verify Vercel. Then move to next product blocker.

## Candidate check 2026-12-21

- [First CI](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50831153132) actually passed all 125 Node tests, lint, typegen/typecheck, diff and production build. Chromium never ran: ubuntu-latest moved to 26.04 and Playwright 1.55.0 cannot install there. Pin free public Ubuntu 24.04 runner, add eSpeak for generated original audio and retry.
- Added new Chromium clip fixture: two unseen compositional cases (router negation and meeting times 14:10/14:45), authored SRT, actual generated WAV playback, tutor/translation comparisons with explicit original-only classification, save/reload, export/import without media and disabled listening in clean context. Results pending; no claim of ASR/live YouTube or generalized translation accuracy. Continue by inspecting latest branch Actions.
