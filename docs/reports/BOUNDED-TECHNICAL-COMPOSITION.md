# Bounded technical sentence compositions — 2026-12-21 ET

Base `bbb0da8b1272a4fbbfb489187c21b0fb99f96199` (both Vercel checks successful). Verified candidate `0024606e23a4578245ae9331475d81a708498412`, [CI 50963020272](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50963020272).

## Evidence-driven scope

Previous [actual model-output integrity audit](MODEL-OUTPUT-INTEGRITY-CPU.jsonl) found neither free local pack had a strict pass on the four new alarm/modal-negation, clock, micrometer comparison and DNS caching examples. Extend the existing closed grammar with separately composed subject, verb/tense, deontic polarity, temporal connector, condition, dimensional comparator and explicit clock slots. Consume the full sentence; unknown clauses, units, modal scopes and ambiguous/malformed clocks abstain. No whole-sentence substitution, no changed model decoder, no inferred day-part. A morning time uses an explicit sáng marker (midnight 00:xx, noon 12:xx); afternoon uses 24-hour notation. The old schedule/mass rules remain. The broader language pair and general semantic accuracy remain unverified.

## Actual model inference and selected output

[34 raw CPU rows, before and after selection, references and conservative grades](BOUNDED-TECHNICAL-COMPOSITION-CPU.jsonl): OptimaMT and M2M100 q8, 17 authored examples each (4 prior failures, 8 new in-scope compositions, 2 old regressions, 3 out-of-scope controls). Both packs ran actual CPU inference using the same raw output for before and after; baseline uses the prior grammar from the tracked base revision. No paid API or new model. In-scope fresh examples are deliberately authored for the grammar, not independent blind holdouts. The grade is a narrow manual review of complete meaning; source-only is not a pass. A rule result is not model credit.

| Selected path | Strict | Partial / awkward | Wrong | Source-only |
| --- | ---: | ---: | ---: | ---: |
| Primary before | 2/17 | 3 | 5 | 7 |
| Primary after | 14/17 (14 rules) | 0 | 2 | 1 |
| Alternate before | 4/17 | 2 | 8 | 3 |
| Alternate after | 15/17 (14 rules, 1 model) | 1 | 1 | 0 |

Twelve new in-scope selections match the authored references (4 prior failures + 8 new combinations) and both old rules still match. The primary's “Báo động không được âm thanh...” becomes “Còi báo động không được kêu...” by composition; DNS cache and expiry, 12:08 a.m. vs 12:48 p.m., and 0.45 micrometers with negation match. M2M100 already had correct fresh sensor output; this is not a recovered error for that pack. Outside-scope controls remain on the unchanged model path, e.g. M2M100 correctly translates the unless clause, but both models still mistranslate DNS resolver with “may ... for ten minutes”, and the alternate renders release as “phát hành” (partial). No general fluency metric or claim; arbitrary technical relations outside these slots need actual evidence.

## Learner flow

[Actual Chromium outputs and observations](BOUNDED-TECHNICAL-COMPOSITION-BROWSER.txt). Original eSpeak WAV with 4 authored SRT cues (not ASR/YouTube). Actual four fresh EN–VI cue results and sentence tutor text match references. Selected final DNS cue via keyboard-save workflow, actual bounded playback paused at 20.958007s, saved structured suggestion and a learner paraphrase persisted on separate reloads and did not transfer to adjacent cue. 390px dark + 1280px light, reduced motion, zero model downloads/dialogs/external POST for this clip. Rules explicitly labeled unverified structured suggestions, learner annotation separately labeled.

Regression: actual old mixed-boundary sensor full-sentence study now matches reference using the new rule; alternate browser model still outputs “micrometer” English spelling and is saved as model draft, then manually corrected, playback paused 7.575114s. Live NASA publisher captions/media output-integrity and mixed-context scripts pass (actual replay paused 15.535637s and 15.524891s; YouTube intentionally blocked; NASA translations still not broadly correct). Existing joined-cue, technical speech and optical recovery scripts pass. 150/150 Node, lint, typegen/typecheck, build, diff check, seven Chromium scripts, 34 CPU output rows, both jobs successful.

## Next

Keep link-first arbitrary YouTube/playlist ingestion, valid audio/ASR and broad EN–VI context as incomplete. Do not implement endless exact sentence templates; further quality work should prioritize broader evidence-driven approaches and learner recovery for out-of-grammar errors. No new provider, paid service, or rights change. 
