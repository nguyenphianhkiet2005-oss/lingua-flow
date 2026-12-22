# Reviewed publisher article links (2026-12-21 ET)

Candidate `663ba6db841bae7223b0d03dad7fa2162e63f808`, [CI 50972363437](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50972363437). Existing reviewed NASA article URLs resolve to their existing exact catalog IDs. A shared Bennu article requires explicit selection, never the first arbitrary match. Changing the pasted URL clears that selection and any previous error/fallback. Exact reviewed HTTPS origin/path only (optional query/hash, trailing slash); arbitrary URLs do not trigger a new network fetch. No new provider, rights expansion, or user URL fetching. Existing YouTube IDs and local recovery remain; caption failure also offers the existing linked local audio flow.

## Evidence

- 151/151 Node tests, lint, Next typegen, TypeScript, production build and diff check pass. Initial candidate `35ed5dc` CI `50972188687` passed Node but lint flagged the event-only polling deadline; switched to monotonic event helpers outside render and reran.
- Chromium real publisher captions and actual publisher WebM (YouTube blocked, not replaced with media fixtures): article input → exact selection → lesson → click timed cue → genuine playback → reload → same cached lesson, no second caption request. Wrong host rejected before requesting captions; ambiguous article rejected until explicit selection; changing URL clears selected ID.
- Moon `vUQAc0RYjzc`: 82 live cues, 226.824s media, cue 3 advanced to 6.094877s (390px dark).
- Shared article first sight `EI9vWvtl9lA`: 6 cues, 27.2s media, cue 3 advanced to 10.423488s; bounded replay paused at 15.783152s for 10.260–15.640s cue (390px dark).
- Shared article spectrometers `HOWy7EY4sHs`: 16 cues, 62.866s media, cue 3 advanced to 11.219993s; bounded replay paused at 15.529258s for 11.060–15.360s cue (1280px light). Exact media paths, no overflow, reduced motion, dictation answer, switch back and reload checked.
- Existing YouTube link regression: five live NASA caption sources (82, 41, 42, 6, 16 cues), lesson, reload, cached reopen. Playlist regression: fixture playlist metadata/errors/retry and actual NASA captions, desktop light/mobile dark; keyboard selection and exact ID preference. Not proof of arbitrary YouTube playlists.
- New linked audio button in the error panel routes to the existing local import flow; this run did not separately test ASR from that button. No auto-transcription from remote media, no new translation benchmark, and no general fluency claim.

## Next

Arbitrary link-first remains incomplete. Investigate explicitly authorized publisher audio fallback with real browser CORS/decode/ASR evidence, no YouTube extraction or server proxy. If publisher fetch fails, preserve local file recovery. Continue out-of-grammar translation quality/recovery rather than expanding narrow templates. Production Vercel status must be checked separately for the new main commit.
