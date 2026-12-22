# Model output integrity — 2026-12-21 ET

Base `a56ca5d008e5f8828929f5db9b251e8513a05f2b` (both Vercel checks success). Candidate `7565bf98bcb5058b515a89686fd63fda016bd99b`, [CI 50955114635](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50955114635).

## Evidence and scope

Past actual NASA audit ([before](BENNU-LIVE-TRANSLATION.jsonl)): 16 source cues, 6 source-only, 10 wrong/partial, 0 strict. The small model rendered standalone OTES as “Comment” and repeated “sau đó” four times and “cộng” repeatedly in adjacent cues. Actual first candidate CPU also produced a triple “Vì vậy” loop on cue 13. These are decoding failures, not translation variants.

Use the model-only semantic warning shared by timed captions, saved study answers, cached suggestions and explicit alternate comparison. Do not infer meaning from an isolated 3–10 letter ASCII uppercase label; show original with a clear explanation and allow learner entry. Reject adjacent repeated one-token runs of 4+, or two/three-token runs of 3+, with a conservative allowance for repeated source phrases (which can collapse into repeated single words after translation). No sentence-specific substitution or deletion of learner data. Uppercase titles may also abstain; and less obvious repetition, missing content, and wrong terminology can still pass. This is abstention, NOT improved fluency or a verified bilingual result.

## Actual inference and references

[22 exact CPU output rows](MODEL-OUTPUT-INTEGRITY-CPU.jsonl) from OptimaMT/en-vi and M2M100 418M q8, existing free local packs; references authored prior to execution. Each row shows raw, corrected, fact check, warning, shown value and conservative manual assessment. OptimaMT: **2/11 strict**, 6 source-only, 2 partial/awkward, 1 wrong. Alternate: **2/11 strict**, 3 source-only, 4 partial/awkward, 2 wrong. No new claim of improved translation correctness. Fresh HVAC is corrupted by both packs and now source-only; fresh negation, clock, measurement and DNS examples have no strict passes. Intentional repeated wait phrase and old clock contrast still pass on both. Mass is conservative partial (locale/spelling or plural). The fresh measurement alternate retains 1.4 micrometers but weakens “traps” to “can contain”; never count that as correct. The audit calls raw models directly, not structured-rule selection.

## Learner flow

[Live post-change subtitle rows](MODEL-OUTPUT-INTEGRITY-LIVE.jsonl) and [browser observations](MODEL-OUTPUT-INTEGRITY-BROWSER.txt): actual NASA publisher 16 cues and WebM, actual Chromium WASM model, deliberately blocked YouTube player. **9 source-only, 7 wrong/partial, 0 strict** before learner editing. Three previously misleading cues 8/12/13 now source-only. Cue 14 also withheld with a repetition warning in this run (was already withheld for terminology previously). The learner selected label OTES, saved “OTES (máy quang phổ phát xạ nhiệt)” as their own meaning, reopened and saw the exact same annotation, without affecting the neighboring cue. Replay of selected cue 2 ended paused at 15.528484s. Responsive 390px dark and 1280px light, reduced motion, no external POST; actual model, media, caption retrieval; learner interaction automated, not a human listening assessment.

Regression: actual mixed-boundary NASA replay paused 15.53429s; generated original WAV and authored SRT (not ASR) replay paused 7.572215s, model draft and manual correction persisted; joined-cue and optical recovery checks passed. 148/148 Node including registered regression tests, lint, typegen/typecheck, build, diff and five Chromium scripts passed. First iteration 50954159737 passed 145 existing tests but omitted new test registration; final CI includes all three new tests. Intermediate CI cancelled by successive branch push.

## Next

Do not claim completion of arbitrary link-first, broad EN–VI semantics, ASR, or mastery features. Next priority: meaning preservation for technical relations and polarity outside covered rules; actual fresh DNS/negation/measurement failures above, compare local candidates and avoid sample-specific shortcuts. No paid service, external AI sentence POST, secret or new provider.
