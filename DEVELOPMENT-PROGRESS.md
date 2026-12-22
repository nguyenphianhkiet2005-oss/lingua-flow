# LinguaFlow development progress

Updated: 2026-12-21



## Native iPhone/iPad build and real media regression (2026-12-22; candidate branch only)

- CI 50991336462 completed green: unsigned simulator app build and actual `simctl launch` on iPhone 17 Pro and iPad Pro 13-inch (M5). These were smoke launches, not interactive tests. New candidate uses Xcode >=26 as required for submission (Apple: https://developer.apple.com/support/upcoming-requirements/), authentic original synthesised speech fixture with authored bilingual SRT (not ASR or model output), hosted XCTest with AVPlayer for import, actual time/rate/seek, repeat, save/reopen, misalignment and bad media rejection, separate records. Native model now validates playable media/duration, guards asynchronous seek and avoids persisting old position during restore; pause flushes position. Tests pending on both simulators; no physical device or store build.

## Native iPhone/iPad first slice (2026-12-22; candidate branch only)

- `work/ios-native-lesson` candidate `c667a970243a81c535549bc736ba92b93f43f571`, [CI 50991336462](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50991336462): Swift parser/alignment and JSON round-trip compiled and passed; Xcode 16.4 / iOS simulator SDK 18.5 built unsigned universal iOS simulator target successfully. iPhone 17 Pro and iPad Pro 13-inch (M5) smoke launch passed. No physical device, interactive import/playback UI test, production archive or store approval yet.
- SwiftUI + AVKit own native layout and local media with paired learner-supplied SRT/VTT, separate library records and saved sentences. No automatic translation or arbitrary links yet. [Native scope](native/ios/README.md). Follow candidate branch first; next exercise actual authored audio/video import, playback/reload and save/review on simulator; add authorized publisher/translation and native UI tests. Production target submission Dec 29 conditional, no purchase/signing or account changes.
- Separate `work/mobile-pwa-launch` candidate `f30a8dba77f79d6c1698265d8400fd4813dddfa3`: 5 Chromium viewport and live NASA regression passed previous run; WebKit caption persistence remains blocking, bounded retry CI 50991535216 failed WebKit caption storage again (Chromium five contexts pass); diagnostic locator also matched several main elements. Neither candidate merged or deployed. Current main b6a2778 has both Vercel checks successful.

## Reviewed publisher article links (2026-12-21)

- [Evidence and scope](docs/reports/PUBLISHER-PAGE-LINKS.md): paste five reviewed NASA article links (four distinct pages); shared Bennu page requires exact video choice. No arbitrary URL fetch or new provider. Reset stale choice/error, preserve YouTube link and local recovery.
- Candidate `663ba6db841bae7223b0d03dad7fa2162e63f808`, [CI 50972363437](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50972363437): 151/151 Node, lint, typegen/typecheck, build, diff check and three Chromium scripts pass. Real NASA captions/WebM for three article-linked videos (82/6/16 cues), playback, bounded replay, reload and cached reopen; five YouTube-link publisher regressions; playlist fixture with live NASA captions. Prior main `da1b9f9` both Vercel checks success. New main requires independent deployment check. No arbitrary YouTube support or new translation quality claim.
- Next: evaluate authorized publisher audio fallback with actual browser CORS/decode and local ASR; continue general translation recovery. No extra paid provider. 

## Bounded technical sentence compositions (2026-12-21)

- [Evidence and boundaries](docs/reports/BOUNDED-TECHNICAL-COMPOSITION.md): compose independent slots for modal negation/temporal clauses, DNS cache expiry, micrometer comparative and explicit a.m./p.m. clock contrast. No full-sentence lookup or new model. Actual 34 CPU rows (4 prior failures + 8 fresh in-scope compositions + 2 old regressions + 3 out-of-scope controls per model): strict selected primary 2/17 → 14/17, alternate 4/17 → 15/17; 14 after selections each are rules, not model gains. Of the new scoped 12, all match refs; fresh examples authored in scope, not blind holdout. Out-of-grammar DNS and other errors remain; source-only not correct.
- Candidate `0024606e23a4578245ae9331475d81a708498412`, [CI 50963020272](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50963020272): 150/150 Node, lint, typegen/typecheck, build, diff check, seven Chromium scripts, actual CPU benchmark pass. New original WAV + authored SRT (not ASR) 4 fresh cue + tutor outputs match refs; actual replay paused 20.958007s, keyboard save and learner correction persisted on reload, neighbor isolation, mobile dark/desktop light/reduced motion, no downloads/external POST. Prior mixed-context sensor now structured full-sentence match, actual alternate draft still retains English unit, edit/reload works; actual live NASA publisher regressions pass with YouTube blocked. Prior main bbb0da8 both Vercel checks success; verify new deployment independently.
- Next: arbitrary link-first and broad translation still incomplete; prioritize broader generalization or learner recovery outside finite slots, no new costs or rights changes.

## Model output integrity and actual live learner recovery (2026-12-21)

- [Evidence and boundaries](docs/reports/MODEL-OUTPUT-INTEGRITY.md): isolated uppercase labels and abnormal repeated decoding now remain source-only instead of presenting invented translations. Exact learner annotations remain editable and persisted. Actual CPU 22 references: both models 2/11 strict each; primary 6 source-only, alternate 3; other outputs wrong/partial. Fresh negation, clock, measurement, DNS not strict passes. No new fluency claim.
- Candidate `7565bf98bcb5058b515a89686fd63fda016bd99b`, [CI 50955114635](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50955114635): 148/148 Node, lint, typegen/typecheck, build, diff, five Chromium scripts. NASA publisher WebM/captions actual 16 cues: 9 source-only, 7 wrong/partial, zero strict (prior 6/10/0); 3 misleading cues now withheld. OTES learner annotation retained after reload and isolated from neighbor; actual replay paused 15.528484s, mobile dark/desktop light/reduced motion, no external POST. Mixed-context real publisher and original authored WAV/SRT regressions passed; not ASR/live YouTube. Previous main a56ca5d both Vercel checks success; verify new deployment separately.
- Next: fresh technical relation/polarity evidence, compare actual model outputs against refs; do not treat source-only as correct or sample-specific repairs as general quality. No costs or new providers.

## Mixed-boundary complete-sentence study (2026-12-21)

- [Actual audit and boundaries](docs/reports/MIXED-SENTENCE-STUDY.md): selected interior cue can access a complete sentence across mixed start/end caption boundaries; study-only, no false time alignment or overlay. Exact selected cue is saved, neighboring mixed cue remains separate. Conservative bounded segmentation and abstention, old whole-cue flow unchanged.
- Candidate `25c61ead5ef026f8c10e7be26ec04b281fd3e28a`, [CI 50946381479](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50946381479): 145/145 Node, lint, typegen/typecheck, build, diff, four Chromium scripts, 28 actual CPU outputs with reference. Primary full context 2/7 strict and 5 source-only; M2M100 3/7 strict CPU, 1 blocked, 3 wrong/partial. New sensor fragment wrong, full CPU correct; browser alternate preserves measurement but English unit spelling remains. Real espeak WAV/SRT (not ASR) replay paused 7.564521s, save model answer, reload, edit Vietnamese reference and reload. Actual NASA publisher WebM/captions: primary still source-only, alternate inaccurate, manual reference save, selected cue ID, replay paused 15.522658s, reload and neighbor isolation. Mobile/desktop, dark/light, reduced motion, no outside POST. No general accuracy claim or new paid services.
- Next: observed acronym-only corruption/repetition and context-aware technical term recovery, test new and regression examples; arbitrary link-first and automatic bilingual fluency remain incomplete. Prior main e4e2f92 both Vercel checks success. New deployment to check independently.

## Optical translation guard and actual Bennu context audit (2026-12-21)

- [Evidence and remaining blocker](docs/reports/BENNU-CONTEXT-AUDIT.md): actual CPU baseline and after for 3 regression + 5 fresh sentences across two models. Prevent the 0.8 micrometers → meters scale error and missing spectrometer/wavelength/encrypted backup meanings. 3 previously wrong primary outputs now source-only, not counted as correct. No new model or invented correction.
- Candidate `19df2f1d27ae20fc5722e2130ca69db2808b56d7`, [CI 50935859269](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50935859269): 142/142 Node, lint, typegen/typecheck, build, 3 Chromium, CPU audit. Real authored WAV/SRT, primary blocks two optical errors, actual optional M2M100 retains key meanings but needs Vietnamese terminology edit, manual reference saved, bounded playback and reload. Live NASA 16 cues: 6 source-only, 10 wrong/partial, zero strict passes; selected mixed-boundary cue has no full context, real replay paused 15.547534s, suggestions persisted after reload. Existing joined-cue regression passed, including desktop/mobile themes/reduced motion. No general bilingual accuracy claim.
- Next: mixed-boundary study context, actual joined model output vs independent references, retain original timing/source-only and learner correction; handle acronym corruption/repetition using measured evidence. Prior main 19ea19f had both Vercel checks success. New deployment status to be checked independently.

## NASA Bennu link-to-listening flow and real SRT fallback (2026-12-21)

- Extended exact publisher catalog from 3 to 5 videos; 2 Amy Simon interviews have distinct IDs/captions/WebM on the same official NASA page. Direct publisher playback now available for 3 exact videos; user explicitly switches player, no arbitrary source fetch/rehosting or new provider. [Provenance and evidence](docs/reports/BENNU-PUBLISHER.md). First CI second source 502; subsequent real probe showed official SRT one-digit hour/dot rejected by precheck, now accepted with valid timing signature.
- Candidate `1abda92ef4ed82a14ba622e4446019d98a3abbe2`, [CI 50925941124](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50925941124): **140/140 Node**, lint, typegen/typecheck, build, diff, 3 Chromium scripts. 16 live SRT cues match live VTT exactly after simulated VTT error. New actual publisher WebM 27.2s / 6 cues and 62.866s / 16 cues; select cue 3, bounded replay paused at 15.789738s and 15.521683s respectively (end 15.640/15.360s), reference-text dictation check, switch/reload/cache; 390px dark, 1280px light, reduced motion. Regressions existing NASA 82/41/42 caption cues and Moon live playback; playlist events fixture. No human listening/YouTube live playback or automatic translation quality claim.
- Next: actual EN–VI context audit of new publisher clip with independent reference, preserve errors/source-only as non-passes and compare on fresh & regression negation/clock/measure/technical cases. Rights and general YouTube provider/ASR limits unchanged; no new spend.

## Shared video/playlist link and exact-video recovery (2026-12-21)

- A shared watch or short URL with `list` now offers an explicit accompanying playlist action while keeping “Bắt đầu học” as one-click direct import. Selecting the playlist initially prefers the exact pasted video ID, not the player's default position; later player callbacks cannot replace the learner's manual selection. If the player fails or does not include the pasted ID, the learner can still open the exact video directly, without falsely attaching it to an unread playlist. Pure playlist URLs and cached exact-pair reopening are retained.
- Candidate `36af80929fb2c32df41f56173173708676dc7ffa`, [CI 50915376953](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50915376953): **138/138 Node**, lint, Next typegen/typecheck, build, diff check, three Chromium scripts passed. On 390px dark and 1280px light with reduced motion, playlist events were **fixtures** (deliberately mixed list IDs); checked preference, manual override, error/retry, missing ID, keyboard selection, fallback, persisted lesson and cache. Direct recovery fetched **live** NASA publisher captions for `eigL8om7ulM` (41 timed cues) and verified exact video ID, transcript and reload on both layouts. Regressions: NASA publisher captions 82/41/42 cues, cached reopens, and explicit source-language mismatch confirmation. No arbitrary provider request, model change, new service or cost.
- No new claim of live YouTube playback, actual playlist membership for the fixture, transcription of arbitrary YouTube audio, or improved translation quality. Official NASA pages for the other two catalog videos explicitly credit third-party music, so this change does not add direct media playback sources. Next: continue link-first with legally sourced captions/audio and / or independently verified translation; retain manual fallback and rights boundaries.

## Held-out browser model evidence and clock recovery (2026-12-21)

- [Held-out report](docs/reports/ENVIT5-HELDOUT.md): 4 regression + 12 fresh EN–VI; 48 baseline CPU, 48 post-change CPU and 16 Chromium WASM candidate rows with actual output/reference. EnViT5 browser 14/16 strict incl. 2 rule answers, still wrong physical disconnect and blocked percentage-points; CPU 12/16 after versus 3/16 primary, 8/16 M2M100 in this narrow authored audit. ~305.3 MiB download, 4.684 s init in runner; JS heap excludes WASM/native; physical low-RAM device not verified. Upstream OpenRAIL vs conversion WTFPL unresolved, no new model enabled.
- Restore only explicit omitted source clock period with matching digits/time preposition and complete fact check; whitespace after colon harmless, conflicting periods unchanged. Guard measured opening/closing, firewall allow/deny and resistor/capacitor omissions. Two wrong primary and one wrong alternate output now blocked, not counted as translation. Actual WAV + authored SRT: previous pump M2M100 recovered correct 23:40; fresh clinic primary/alternate failed, manual reference saved, actual bounded playback/reload, mobile dark/desktop light reduced motion. No YouTube/ASR claim.
- Candidate `ff70f6945ec3c77b89c38898963f071bb0249ba8`, [CI 50903664427](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50903664427): 136 Node, lint, typegen/typecheck, build, diff, isolated browser candidate and two Chromium app flows passed. Initial CPU success/browser harness import failure fixed. No paid service, no production candidate model. Next prioritize link-first coverage and broader accuracy while rights/device evidence remains open.

## Contextual translation candidate evidence and recovery (2026-12-21)

- [Open translation candidate report](docs/reports/OPEN-TRANSLATION-CANDIDATES.md): actual q8 CPU results for OptimaMT, M2M100, EnViT5 and VinAI ONNX conversion on 8 regression + 14 new authored EN–VI cases, before/after. EnViT5 promising (14/22 strict incl. 4 rule answers vs 6/22 primary and 10/22 M2M100 in this narrow audit), VinAI conversion repeated words; no new model enabled. No source-only cue counted as correct.
- Guard encryption adjective order, data backup, electrical fuse, certificate expiry and exact explicit voltage/rejection; measured four previously wrong primary answers now blocked, not claimed translated. New real local eSpeak audio + authored subtitle mobile Chromium lesson: primary 0/2, existing opt-in M2M100 accepted/saved 2/2, selected cue, bounded playback and reload pass. No YouTube/ASR claim.
- Candidate `b74ed84a323fc9f77992fb17d5924c4911e944f3`, [CI 50892521636](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50892521636): 133 Node, lint, typecheck, build, diff check, three Chromium flows pass. Next evaluate EnViT5 browser resource/held-out accuracy and upstream license before product runtime; no paid services.

## Explicit caption language and exact cached lesson pairs (2026-12-21)

- Paste URL searches exact source/target cache; alternate or detected different source requires explicit confirmation, or existing file/transcript/audio recovery. Unsupported/missing/ambiguous language is not guessed. Pair/link/playlist changes invalidate a pending choice. No overwrite of existing lessons or automatic language preference change. First candidate exposed fast pair changes reopening wrong lesson; guard asynchronous hydration against changed local snapshot and use existing pending mirror for settings.
- [CI 50881193694](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50881193694): **131/131 Node**, lint, typegen/typecheck, diff, build, four Chromium scripts. Live NASA 82 cues with mismatch confirmation, reload, cached alternative, authored French SRT as separate lesson, exact-pair cached reopens, missing-language synthetic response rejected. Keyboard, 390px dark/1280px light/reduced motion; playlist and file fallback fixtures; 3 live NASA caption sources 82/41/42. [Evidence](docs/reports/CAPTION-LANGUAGE.md). No new model/ASR verification or general YouTube playback claim, no paid service.

## Technical relation translation and fresh learner clip (2026-12-21)

- [Actual CPU outputs and references](docs/reports/TECHNICAL-RELATIONS.md): 13 prior + 15 fresh sample compositions/controls, existing OptimaMT and M2M100 q8. Closed whole-sentence construction for router past/negative forwarding, password expiry with explicit duration, network switch connection, and negative disconnect-before/until completion. Four previously wrong primary technical examples now exact; previous 11 non-rule set 6 meaning-equivalent, 5 original-only. Fresh primary 12 exact (10 new technical + 2 old grammar clock/mass), one physical-switch equivalent, two out-of-grammar wrong raw blocked. Alternate physical switch still wrong, 12 exact selected via rules, two blocked. Not a blind evaluation or general accuracy score; no default model change. Model omission checks guard technical signals only, not full meaning.
- [CI 50869902135](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50869902135) 130/130 Node, lint, typegen/typecheck, diff, build and 3 Chromium scripts pass. New original WAV with authored SRT: both new technical subtitle and Học câu match exact references; keyboard save, actual bounded playback and reload retained media/answer; 390px dark/1280px light reduced-motion, no model download or external POST in structured clip. Prior real-model primary refusal/alternate recovery and old grammar/learner edit/pair isolation regressions pass. Not live YouTube or ASR. Return to link-first and broader context; no paid service.

## Interrupted backup import recovery (2026-12-21)

- Portable transcript runtime marks exact validated metadata from its own import. If lesson-index write fails after cues commit, retry can attach only the identical untouched imported runtime; no overwriting/deleting existing lessons, media or other orphan runtimes. Learning-data replacement now awaits both local snapshot and one mirror transaction with migration markers; caught failure restores snapshots written by this attempt, incomplete/uncertain status explicit. Successful replacement still requires confirmation; partial new transcript can remain and is skipped on retry. Old v1 supported. No ACID claim across storage/browser crash/tabs or unrecoverable storage errors.
- [CI 50858106486](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50858106486): 128/128 Node, lint, typegen/typecheck, diff, build and 3 Chromium scripts. Three separate injected write failures in `browser-lesson-backup.mjs`: lessons after cue commit, saved-sentences local snapshot, and actual mirror transaction put after clear. All alert incomplete, preserve existing answers in both stores, then reload/retry/reload exactly one imported lesson with saved answer and unchanged existing/orphan media; no external requests in fixture. Cancellation/duplicates/invalid/old file, 390px dark and 1280px light reduced-motion pass. Original WAV exact previous two cue outputs and bounded actual playback/reload, transcript-only restore, actual model saved-answer/notebook/review regression pass. [Detailed evidence](docs/reports/BACKUP-STORAGE-RECOVERY.md). No live YouTube/ASR new testing. Return to contextual translation and main learning flow next.

## Local-model technical fact audit and learner recovery (2026-12-21)

- [Actual CPU model comparison](docs/reports/MODEL-FACT-AUDIT.md): 11 new non-rule holdouts + 2 regression, existing OptimaMT and M2M100 q8. Primary preserves meaning on 2 new examples, 5 previously wrong now blocked, 4 still wrong; exact regression remains. Alternate private key exact, motor unit retained but awkward and milligram subject still wrong. General targeted safeguards for explicit current/milligram amount and contrast, time of day, private key and circuit breaker; no exact-sentence patch or engine replacement. Original-only is not translation success.
- [Candidate CI](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50847042328) 128/128 Node, lint, Next typegen/typecheck, diff, build and two Chromium scripts pass. Actual original speech WAV and authored SRT: both inaccurate primary cues stay original-only, direct tutor warning, explicit alternate exact private key, save, actual bounded playback, persisted after reload, second cue remains untranslated. Regression includes legacy model warning, pair isolation, keyboard, dark mobile/light desktop/reduced motion, no external POST. Not live YouTube or ASR. Next: remaining technical/semantic failures and fresh holdouts, backup storage failure.

## Portable transcript backup and new original clip (2026-12-21)

- Optional v1 transcript section in JSON export/import retains lesson/cue identities, timestamps, origins, source metadata, language pair and separately exported saved study answers. Existing lessons and orphan runtime IDs never overwritten; existing learning-data replacement explicitly confirmed, old exports remain supported. Media blobs, model packs and generated translation cache excluded. Restored local transcript remains readable without audio; listening unavailable. Partial localStorage failure can leave an orphan runtime; quota failure not exercised, not a complete media backup.
- [Candidate CI](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50833924967): 125/125 Node, lint, typegen/typecheck, diff check, build, three Chromium fixture scripts passed. Initial CI failed before Chromium because ubuntu-latest moved to 26.04; pin 24.04 resolved. Authored pasted transcript backup/restore, cancelled and duplicate import, wrong/old file, saved answer and approximate origin reload, 390px dark/1280px light/reduced motion, pasted playlist regression. Original eSpeak WAV with authored SRT used actual Chromium playback, bounded pause, saved answer/reload, clean browser without media and disabled listening. Not live YouTube or ASR verification.
- New clip actual subtitle and direct study outputs matched both human references: router negation ("Bộ định tuyến không chuyển tiếp các gói tin đến nút kế tiếp.") and meeting 14:10 not 14:45 ("Cuộc họp bắt đầu lúc 14:10, không phải 14:45."). Separate direct-function test of 8.75 grams salt also matched. Existing telescope and train references passed regression. No new model or pair claim. Next: verify storage failure recovery and out-of-grammar actual local-model translation with evidence.

## Linked local audio recovery for YouTube and playlist (2026-12-18)

- One local recovery flow retains the exact video URL, selected playlist position and language pair. Accessible explicit rights checkbox and file selection from direct link, picker, saved playlist or failed caption preparation. Existing consent-gated Whisper draft/replay/edit/confirm remains in the lesson; timestamps belong to local media only. YouTube remains a reference link, never a second player for that local lesson. Reopen from cached local file, preserve captions if missing, create a separate lesson for different media. No automatic stream extraction, external audio transfer, or paid service.
- [Verified candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50401811707): 120/120 Node checks, lint, typegen/typecheck, diff check, build, seven Chromium scripts passed. Real NASA publisher speech excerpt and Tiny.en actual result matched the 19-word reference ignoring case (Moon/moon); fixture playlist/caption failure, permission, invalid file, cancellation/selection changes, consent, staged draft, timed playback, acceptance, reload/cache, playlist continuation, 390px dark/1280px light/reduced motion and no external POST in fixture. Legacy local and SRT fallback passed; NASA live 82 captions in playlist regression. No verification of arbitrary live YouTube audio or timing alignment with the linked video.
- Translation regression: actual direct outputs match 11 authored structured references and both contextual charge senses; batch matches 8/10 exact references, real OptimaMT door prohibition preserves meaning, river-bank mistranslation blocked. No model change or general accuracy/multilingual claim.

## Unified direct sentence translation with shared caption rules (2026-12-18)

- Direct Translate now prefers the exact usable saved answer, the same bounded structure/context rules as captions, then the existing consent-gated OptimaMT fallback. Recognized groups default to full-sentence translation with an explicit fragment-only action. Display provenance/evidence, preserve existing edits and blocked old answers for explicit correction, do not overwrite data automatically. Unavailable automatic pair clearly labeled, optional M2M100 remains available. Shared saved-answer and rule selection helpers prevent drift between tutor and caption.
- [Actual 13-sample CPU comparison](docs/reports/UNIFIED-TUTOR-TRANSLATION-BENCHMARK.md), OptimaMT and M2M100 q8: 10 selected rule-covered cases match the authored references; one non-rule OptimaMT response preserves the door prohibition and two are blocked. M2M100 retains voltage where OptimaMT failed but still mistranslates river bank and context. Covered examples include old telescope/train/firewall and new negative server, sensor, bus times, grams, electrical current, two charge senses. Not a general accuracy rate or model change.
- **120/120 Node tests**, lint, typegen/typecheck, build, diff check, [eight Chromium scripts](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50383827749) passed. Synthetic SRT, 11 structured direct answers, contextual port/charge, grouped telescope/train, explicit fragment consent refusal, unsupported pair, actual OptimaMT/M2M100 inference, blocked draft recovery and user edits, save/reload/notebook/review, pair isolation, keyboard, dark mobile/light desktop/reduced motion, no external POST in relevant fixtures. Existing batch/combined cue regressions and opt-in comparison pack removal retained saved answers. No new automatic language pair, live arbitrary YouTube, broad accuracy claim, or paid API.

## Model-only terminology omission checks and in-lesson recovery (2026-12-18)

- [Actual twelve-sentence CPU results](docs/reports/MODEL-TARGET-PREFIX-BENCHMARK.md): OptimaMT vs Xenova OPUS with/without target prefix and existing M2M100. Identical OPUS conversion outputs; prefix improves time but not overall quality. M2M100 preserves encryption and measurement units on selected samples but mistranslates mercury/river bank/telescope. Keep existing model registry and opt-in comparison.
- Narrow signal guard for English–Vietnamese model drafts, six term/unit signals; applies to both models and cached/previous model captions. Source and explicit Vietnamese term hint remain visible, both direct and batch paths, manually correct/save or compare existing optional model. Old model notebook entry retained and editable, flagged entries excluded from review until corrected. No deletion; manual paraphrases not subject to term heuristic. A lexical signal is not proof of meaning and can falsely warn on paraphrases. No new API or pair verification.
- **118/118 Node tests**, lint, typegen/typecheck, build, diff check, [Chromium](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50373236877) passed. Actual inference on synthetic SRT: 2 exact rule, 2 adequate model, 5 missing-term refusals and 1 existing decimal refusal; manual river-bank correction and actual M2M100 encryption/kPa recovery saved, legacy notebook/review correction, reload, pair isolation, keyboard/mobile dark/desktop light/reduced motion, no external POST. Batch, joined captions, saved review regressions passed. Direct raw firewall remains wrong when structured suggestion not selected; no general accuracy claim or newly verified live YouTube.
 
## Paste a visible timestamped transcript without a caption service (2026-12-18)

- Direct video URL, newly selected or saved playlist video, and caption failure now offer authorized visible transcript paste instead of asking for an SRT/VTT file. Standalone or inline starts, explicit final display boundary, validation and preview before creation. Reject missing/invalid/duplicate/reversed starts, empty/oversized cues and invalid final time; hide stale selection on video change. Keep original video ID, current language pair, transcript-derived overview, cache and playlist context. Create a separate lesson without overwriting earlier records. Direct paste does not request caption/audio provider; no hidden track extraction, new permission or service.
- Per-cue `pasted-start` provenance survives reload. Starts are user-supplied; ends are estimated display boundaries, not verified speech ends. No adjacent-context or joined-cue inference using these gaps, and no timed listening/speaking assessment using such cues. Sentence learning, translation and review remain available. User can replace with accurately timed SRT/VTT; transcript stays local but the embedded YouTube player still connects to YouTube.
- **117/117 Node tests**, lint, typegen/typecheck, build, diff check and [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50363200113) passed. Original author-written paste and IFrame fixtures (not actual YouTube speech/transcript): direct path zero caption API requests, validation, explicit preview, stale selection, playlist fallback, reload/cache, timed practice abstention, keyboard, mobile dark/desktop light/reduced motion. External fixture traffic blocked; no detected outbound transcript. Earlier runs before full fixture isolation saw standard YouTube/Google player telemetry requests without the test transcript strings; no claim the real embed has no telemetry. NASA live caption regression 82/41/42 cues, playlist and SRT fallback passed.
- Direct pasted telescope/train displayed existing structured references, telescope answer saved and reopened. Actual batch regression: eight pre-existing rule outputs exactly matched authored references (including negation, hours, weights and technical terms); actual OptimaMT for the two remaining cases retained door negation meaning but still lost river-bank meaning. Separate 7-rule/2-abstention regression passed. No new model/pair/general accuracy claim. No verified live clipboard format or automatic arbitrary YouTube caption/playlist support.

## Resume a playlist from a prepared lesson (2026-12-18)

- Preserve the last selected playlist's valid video IDs, original indices and selected entry locally when a learner explicitly prepares a video. A successfully opened matching lesson offers previous/next available video and return to the saved list, which survives reload; navigation does not request captions or initialize the playlist iframe. Explicit open reuses cached transcript for the chosen target or requests preparation for that video only. Exact-video authorized SRT/VTT recovery preserves playlist context. No fabricated titles, completion metrics, bulk requests or new paid integration. This is one recent playlist navigation snapshot (not exported), not a full course or multi-playlist library; existing lessons are untouched.
- **115/115 Node tests**, lint, typegen/typecheck, build, diff check and [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50349701242) passed. Fixture IFrame with invalid middle ID, keyboard/error/retry, previous/next, reload, request-count assertions, original SRT recovery fixture and cached return to NASA at 390px/dark, 1280px/light, reduced motion. Actual publisher captions (82 cues) in playlist flow; three NASA live caption regression sources (82/41/42 cues) and exact-video fallback fixture passed. The unavailable video's SRT is test data, not a real transcript; no new live general YouTube/Professor Messer caption or playback verification, no new language pair.

## Automatic complete-sentence caption translation (2026-12-18)

- For bounded contiguous English fragments, prefer a full-sentence structured rule or one local model inference after consent. Numeric continuation is recognized only in the narrow mass pattern after weighs/contains. Keep individual source cues and timestamp alignment; show the full translation once in the transcript and over the marked sentence range during playback, separately from exact saved cue translations. Old cached fragment suggestions are retained but not shown as independent translations of recognized groups. Separate per-cue and group-coverage counts, whole-sentence fact guard, editable/savable grouped answers, exact group IDs/text/language pair persistence, no false active cue in timeline gaps. Model failures remain session-only; no new model or verified pair.
- [Actual 14-sample CPU comparison](docs/reports/JOINED-CAPTION-TRANSLATION-BENCHMARK.md): separate telescope fragment generated 1,274 characters of mostly repetition; complete-sentence rules provide appropriate meanings on ten intentionally covered examples (nine exact references; one equivalent explicit plural). Whole-sentence model still fails four quantitative checks and several semantic cases. No population accuracy claim or paid service.
- **114/114 Node tests**, lint, typegen/typecheck, build, diff check and [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50339691490) passed. Original 11-cue SRT and silent WAV fixture, real media seek/clock, seven cues covered by three rule groups, actual OptimaMT translation of the door negation and blocked wattage, learner time correction, reload, French isolation, keyboard, responsive light/dark/reduced motion and no external POST. Batch, saved translation/review, contextual sense and listening regressions passed. No new live YouTube test.

## Bounded adjacent-context translation and cue-specific saved answers (2026-12-18)

- Added original closed contextual rules for bank/current/port/charge, using only immediately adjacent cues with at most 1.5s nonoverlapping gaps. Ambiguous, distant, unknown syntax and unsupported pairs abstain. Immediate captions, evidence in sentence editor and small contextual glossary; independently saved meanings for repeated text at separate timestamps, joined-group identity preserves existing review data. No network/model request for rules; unverified suggestions.
- [Actual CPU comparison](docs/reports/CONTEXTUAL-TRANSLATION-BENCHMARK.md): 15 original cases OptimaMT q8 vs Qwen2.5-0.5B-Instruct q4, including regression and new context, time, negation, quantity and technical samples. 8/8 targeted rule outputs match references, six repair semantic errors and two retain acceptable meanings. Reject Qwen, which confuses terms even with context and changes time. Not a general accuracy rate; no new verified pair or paid service.
- **111/111 Node tests**, lint, typegen/typecheck, build, diff check and [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50328391977) passed. Original timed SRT fixture, two identical port cues with distinct adjacent contexts, immediate suggestions, keyboard, independent saved corrections, reload, distant-context abstention, responsive light/dark/reduced motion and no model transfer. Glossary verified by unit test. Existing structured fixture and real OptimaMT + saved corrections/joined context/review passed; no new live YouTube verification.

## Local audio transcription review and measured English model (2026-12-18)

- The local media lesson now stages model-generated timed text before replacing any transcript: explicit model download consent, English-only Tiny.en option for English audio and existing multilingual Tiny fallback, playable timestamp validation, listening from a draft cue, editing, explicit acceptance or cancellation. Empty edited text cannot be applied; old captions stay intact until explicit acceptance and provenance survives reload. Drafts are session-only; no audio upload. English sessions are disposed after inference. Other languages and the speaking tool keep the existing model.
- [Actual reference comparison](docs/reports/ASR-QUALITY-BENCHMARK.md): five original synthetic sentences and 7.333s of real NASA narration, CPU q8 inference. Multilingual Tiny 28/52 normalized word edits; Tiny.en and Base.en each 15/52. All match the 19 NASA reference words. The English variants still lose facts in train/firewall and misrecognize telescope, so do not claim general ASR accuracy; choose comparable-size Tiny.en instead of larger Base.en. This is speech recognition, not translation quality.
- **109/109 Node tests**, lint, Next typegen, typecheck, production build, diff check and [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50315951871) passed. Browser actual Tiny.en on a local WAV cut from official NASA media matched the 19-word reference ignoring case, with real playback, consent/decline, blank edit prevention, corrected transcript acceptance, reload and staged replacement cancellation, keyboard, 390px/dark and 1280px/light, reduced motion and no external POST. Existing recorded-voice fixture using multilingual Tiny still misrecognizes telescope; actual NASA publisher playback/captions regression passed. No arbitrary YouTube audio download, new verified translation pair or paid service; other voices, longer files and additional browsers remain unverified.

## Official publisher playback option (2026-12-18)

- Added a source-specific native player option for the NASA Goddard Moon video `vUQAc0RYjzc`. It uses the [official publisher WebM](https://science.nasa.gov/svs/how-nasa-unlocks-the-moons-mysteries/) beside the matching caption and YouTube links, preserves the same lesson and cue controls, and offers return to YouTube or study-only fallback. No media proxy, arbitrary URL, secret, paid service or new language claim. Only this exact video is mapped; other entries include third-party music credits and are not expanded.
- Actual range checks: original 455,030,032-byte MP4 and 31,364,694-byte WebM both returned 206; MP4 metadata timed out in Chromium after 90 seconds. The WebM succeeded in full Chromium: real 226.824-second video, 82 live timed cues, selecting cue 3 advanced clock to 6.098s, return to original iframe and 390px layout passed. YouTube blocking was simulated; NASA media and captions were not. Safari/Firefox, live YouTube and bounded NASA listening are not verified.
- **107/107 Node tests**, lint, Next typegen, typecheck, build, diff check and [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50305623847) passed; regressions include invalid and valid fallback SRT (fixture), real generated-speech WAV listening, and YouTube IFrame callbacks (fixture), light/dark, mobile/desktop and reduced motion. No change to translation model or additional verified pair.

## Bounded structured English–Vietnamese caption suggestions (2026-12-18)

- Added original closed compositional rules for exact declarative technical actions (including negation), time contrasts and mass statements. Unknown modifiers, fragments, questions, tenses and unsupported pairs abstain. Numeric guard retained. Bilingual captions show matching structured suggestions immediately without model download and with unverified origin; the existing model path remains for everything else, with consent and optional M2M100 comparison. Explicit exact cue/pair saved translations take precedence. The sentence editor can use/edit/save the rule suggestion with dedicated provenance; never map joined sentences onto a single timed cue.
- [Actual comparison](docs/reports/STRUCTURED-TRANSLATION-BENCHMARK.md) uses real OptimaMT CPU output against 8 regression and 7 new controlled compositions and 3 abstention probes. Fifteen supported outputs match authored references (not a population accuracy estimate); new firewall negation, router next hop, smoke detector, parcel, meeting time, sugar and camera/lens cases improve or retain the meaning. Rule scope remains narrow, model river bank still wrong; no new verified language pair or paid API.
- **107/107 Node tests**, lint, Next typegen, typecheck, build, diff check and [Chromium verification](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50295617173) passed. Seven new supported fixture cues display without model download, two abstain, exact origin save/reload, learner override, pair isolation, keyboard, responsive light/dark/reduced motion and no external POST. Ten-cue batch regression displays eight rules before consent and actual OptimaMT for remaining two; saved-translation/review regression passed. Live NASA publisher-caption 82/41/42 timed cues and cached reopen also passed, not arbitrary YouTube or live playback verification.

## Whole transcript translation and in-place corrected captions (2026-12-18)

- Added explicit whole-transcript translation to the lesson, with existing model download consent, sequential inference, availability/pending/blocked counts, pause/resume (current cue may finish), original-source fallback and error retry. Exact lesson/cue/source/pair saved translations take precedence in synchronized captions and transcript; joined sentences are not projected onto one timestamp. Unverified model/learner origins are explicit and mismatched facts remain blocked. Unsupported pairs have no automatic translation; invalid replacement files leave the existing lesson intact.
- **104/104 Node tests**, lint, Next typegen, typecheck, build, diff check and [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50285789034) passed. Actual OptimaMT on a synthetic 10-cue subtitle fixture, consent/decline, pause/resume, corrections of wrong and blocked results, persistence, pair isolation, keyboard, responsive light/dark/reduced motion and no external POST. Saved translation and review regression passed. Three live NASA publisher sources provided 82/41/42 timed cues and cached reopen, not a live playback or arbitrary YouTube test.
- [Actual reference comparison](docs/reports/CAPTION-BATCH-BENCHMARK.md): 7/10 suggestions displayed, 3 blocked, not an accuracy rate. Existing telescope/train fixes retained, negation acceptable, several semantic failures remain. [Additional real CPU comparison](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50286268186) shows M2M100 preserves new pump time contrast and salt quantity but mistranslates smoke and telescope; keep smaller model as default and larger model as existing optional comparison. No new verified language pair or paid API. Accepted translations/saved edits persist; blocked inference warnings are per session. Long-video performance and broader devices not verified.

## Local speaking and shadowing in the lesson workspace (2026-12-18)

- Added a Speaking tab for short transcript cues: optional bounded source replay, explicitly requested microphone capture (maximum 30 seconds), local Blob playback, and learner self-assessment after listening. Transcript-only lessons can be read aloud without pretending to have source audio. Permission, unavailable device, cancel and retry states are explicit; in-progress recording releases microphone tracks on stop, cancel, tab exit and page hide.
- Audio is temporary session memory, not uploaded or persisted. Self-assessment evidence uses the existing local practice store/export without an invented correctness or pronunciation score. Optional existing on-device Whisper inference requires consent for an initial ~45 MiB model download; recognized text is saved only if opted in.
- **101/101 Node tests**, lint, Next typegen, typecheck, production build and diff check passed. [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50276226800) used a file-backed generated-speech microphone fixture with real getUserMedia/MediaRecorder/Blob playback, tested denied permission/retry, download consent/decline, track release, ungraded persistence/reload, no external POST, keyboard, 390px/dark, 1280px/light, reduced motion. Not a live human microphone or Safari/Firefox check.
- **ASR quality not verified:** actual Whisper inference returned “I'll tell you what you think.” for the fixture reference “The telescope uses a mirror.”; recognition remains optional with explicit fallibility and no automatic scoring. Listening and real OptimaMT on controlled subtitle samples also regressed successfully, but firewall translation was wrong before learner correction and weight needed correction. No model changes, additional verified translation pair, live YouTube verification, paid API or new cost.

## Timed listening and dictation in the same lesson workspace (2026-12-18)

- Added a dedicated Listening tab for actual short timed transcript cues (0.5–30 seconds). LinguaFlow captions/transcript and sentence tools are hidden while practicing, without changing preferred subtitle mode. The learner plays a selected cue using the existing local media/YouTube player, which pauses at the cue boundary. Player readiness, starting, playing, interruption, timeout and complete states are explicit. External/embedded CC can still be visible; the learner is asked to disable it. No simulated listening score for transcript-only lessons.
- The learner types the heard text, compares with the original subtitle only after the playback clock completes the segment, and can reveal without scoring, retry or move to another segment. Case and ordinary punctuation are ignored while words, negation, numerical values, time/decimal separators, signs and unit symbols are preserved. Attempts retain actual source cue, lesson, source language, typed/reference texts and result in the existing local practice repository and export path. This is an exact-text comparison, not a listening proficiency or pronunciation score.
- **98/98 Node tests**, lint, Next typegen, typecheck, build and diff check passed. [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50267786807) played an original generated-speech WAV in the actual media element (not mocked), checked the clock/pause boundaries, hidden transcript, correct/incorrect negation, reveal without score, local reload, cancel on exit, keyboard, 390px/dark, 1280px/light and reduced motion. A transcript-only fixture blocks playback and scoring. YouTube IFrame testing used controlled callback fixtures for readiness, seek/play/pause at cue end and previous player regression; not live YouTube audio/video verification. Grammar regression and actual OptimaMT inference on synthetic subtitle samples also passed (telescope/train references retained, firewall still incorrect and weight correction needed). No model change, additional verified translation pair, paid API, new service or cost.

## Learn and practice grammar with evidence from subtitles (2026-12-18)

- The in-lesson grammar tool uses nine bounded, original English surface-pattern rules with exact excerpts of the selected subtitle, Vietnamese or English explanations, and original English examples with Vietnamese references. Covers present simple candidates, negation, numerical contrast, selected perfect/progressive/conditional/passive clues, and look forward to. Unknown patterns and non-English sources remain explicit; other explanation languages fall back to English. The structure tool no longer guesses a subject from the first two tokens or pretends to identify all objects/clauses.
- Select the original fragment or a complete joined sentence when available, then launch a grammar comprehension quiz directly from the analysis card. The existing cloze remains alongside rule-specific questions. Feedback states the correct answer and explains the rule. Actual answers, sentence, question, lesson and explanation language are persisted locally, with recovery of a pending practice-results mirror after navigation. This is grammar practice evidence, not a CEFR or subject mastery score.
- **96/96 Node tests**, lint, Next typegen, typecheck, build, diff check and [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50257699972) pass. A synthetic SRT exercises evidence and examples, the 7:15/7:50 joined-sentence numerical contrast, wrong-answer feedback, negation quiz, actual answer reload, no unsupported passive claim for an adjective, desktop/light and mobile/dark, keyboard/reduced motion and zero model requests during grammar. A separate regression runs real OptimaMT with fixture captions: telescope/train translations retained, firewall still incorrect (`Các rào chắn đường giao thông.` versus `Tường lửa ngăn chặn lưu lượng mạng trái phép.`), weight result still requires correction; saved learner references review correctly. No additional verified translation pair, paid API or live YouTube verification.

## Learn, save and review terms in actual subtitle context (2026-12-18)

- Click a source word, optionally choose an adjacent contiguous phrase of up to three source words, inspect a meaning suggestion, edit it and save directly without leaving the lesson. The actual cue, lesson and source/target languages are retained; the same spelling in a different cue/pair remains separate. Model/learner/original-glossary provenance is explicit. Original small English→Vietnamese glossary (24 entries, including distinct bank senses when context is clear) provides selected technical/general terms without a download; unknown terms use explicit local-model consent and can always be manually edited. The glossary does not imply general dictionary or multilingual translation coverage.
- The previous vocabulary tool saved a rule-engine candidate message as if it were a definition. It now opens the actual meaning editor. Existing placeholder records remain in the notebook for correction, are excluded from review and word counts until a real meaning is added, and retain IDs/history. The notebook offers mobile-visible meaning editing; review shows original sentence context. A pending local vocabulary edit is recovered if navigation interrupts the IndexedDB mirror.
- [14 real inference comparisons](docs/reports/WORD-TRANSLATION-BENCHMARK.md): all nine short model outputs were unusable or wrong versus reference; six blocked for empty/overlong/repetition and three semantically wrong. Original glossary provides appropriate meanings for its covered samples without treating those as model outputs. Telescope/train, negation, weight and cybersecurity full-sentence regression remain recorded; no general translation upgrade.
- 93/93 Node tests, lint, Next typegen, typecheck, build and diff check passed. [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50250060581) uses synthetic SRT and actual OptimaMT inference on unlisted word, verifies no model download on decline/glossary, phrase selection, distinct bank contexts, saved/reopened/edited answer, legacy placeholder exclusion and recovery, mobile/dark and desktop/light with reduced motion and keyboard. Prior sentence save/review regression exercised. No paid API or new YouTube live check.

## Optional local translation comparison (2026-12-18)

- The existing lightweight OptimaMT automatic subtitle workflow stays unchanged. Sentence study now offers an explicit M2M100 q8 comparison for the chosen English cue or joined sentence only. First use requires consent for the ~619 MiB download and warns about memory and inaccurate output; declining keeps the existing lesson. The alternate result is separate from the primary suggestion, with the same numeric guard, revision-specific IndexedDB cache, and a button to bring it into the editable answer before saving/review. M2M100's WASM session is released after inference. Settings shows both model states and provides explicit removal of cached packs and translations while preserving saved learning data.
- [Real comparison on 12 samples](docs/reports/MULTILINGUAL-TRANSLATION-BENCHMARK.md): M2M100 improves the firewall examples and retains the parcel's numbers, but introduces a telescope error, mistranslates router forwarding/river bank and loses the temperature sign (blocked). Neither is a generally verified translator. No other language pair is enabled or claimed verified. Model cards and measured outputs are recorded with the benchmark script.
- 89/89 Node tests, lint, Next typegen, typecheck, build, diff check and [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50240887887) verified on-device model inference from synthetic SRT: declining consent (no model download), comparing actual outputs, numeric guard, selecting/saving M2M100, cached reload, review and removal without deleting saved answer; mobile/dark, desktop/light, reduced motion and keyboard. Prior saved-translation flow regression also exercised. No new paid service or live YouTube check.

## Save and review actual translations (2026-12-18)

- Sentence study now saves an actual local-model suggestion or a learner-edited answer, including after a numeric guard rejection. A complete joined sentence is saved separately from its original cue. Identity is lesson/source/pair-specific; updates retain existing review state. The notebook permits correction, and review/dashboard exclude unanswered or legacy placeholder sentences. Recovery retains a pending saved-sentence edit when immediate navigation interrupts the IndexedDB mirror. Saved suggestions remain labeled unverified, and learner corrections have separate provenance.
- [Ten measured decoding comparisons](docs/reports/DECODING-TRANSLATION-BENCHMARK.md) found no semantic gain from constrained decoding: less looping, but only three of eight complete sentences acceptable under existing repairs, two numeric errors blocked, three cybersecurity errors undetected by the numeric guard. Both incomplete fragments remain wrong. Production decoder unchanged, no additional verified language pair.
- 88/88 tests, lint, Next typegen, typecheck, build, diff check passed; [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50233188811) with synthetic SRT and actual local inference exercised saving, joined context, manual correction, reload, notebook edit, review and blank-answer exclusion on mobile/dark and desktop/light with reduced motion and keyboard. No paid API or new YouTube live verification.

## Complete-sentence context translation (2026-12-17)

- In sentence study, adjacent English subtitle fragments can offer a separately labeled full-sentence translation when timing and punctuation support a short, complete sentence. The learner explicitly requests translation; source cue text, timestamps, selection and saving remain unchanged. Ambiguous fragments, gaps, overlaps and other pairs do not produce a suggestion. No new service or model download beyond the existing optional local pack.
- [Seven real model comparisons](docs/reports/CONTEXT-TRANSLATION-BENCHMARK.md) compare raw fragments, joined raw output, existing repairs and reference. Combined input avoids looping fragments and yields correct telescope/train after existing repairs and natural negation, but weight/temperature still fail numeric checks, firewall has an undetected semantic error and river bank is only partially correct. Not a general accuracy claim.
- 87/87 Node tests, lint, Next typegen, typecheck, build and diff check passed. [Chromium candidate](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50224926047) on 390px/dark and 1280px/light with reduced motion exercised a synthetic timed subtitle file, actual local OptimaMT inference, correct telescope/train/negation results, keyboard access, unchanged cues, no context on a complete standalone cue and cached reopen. No caption-provider API or new paid service.

## Accessible playlist-to-lesson flow (2026-12-17)

- Playlist import now offers an explicit keyboard-accessible video selector using the original positions and valid video IDs returned by YouTube's official embedded player. No need to play a video before importing. Manual selection remains stable if the player changes position; changing the URL immediately closes the old picker. Failed playlist discovery supports retry and ignores late callbacks; known valid IDs remain selectable when playback fails. Exact-video subtitle fallback clears when another video is selected. The picker deliberately does not invent video titles.
- 85/85 Node tests, lint, Next typegen, typecheck, build and diff check passed. [Chromium candidate run](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50217104856) exercised playlist **fixture** events on 390px/dark and 1280px/light (reduced motion), keyboard selection, invalid IDs, retry, stale callbacks, exact unsupported-video recovery, editing the URL and cache reuse. Choosing the NASA video in the fixture fetched 82 real timed English cues from the publisher, opened and reloaded the lesson with the correct video ID. Prior player recovery regression also passed. After deployment, a real Chrome session read all 121 valid video IDs from Professor Messer’s public Security+ playlist `PLG49S3nxzAnl4QDVqK-hOnoqcSKEIDDuv` through the YouTube embed; selecting video 64 (`WlOslEy3ztg`) showed the correct create-lesson button, without playing video or calling caption-provider APIs. Arbitrary playlist coverage, captions for that playlist, actual video playback and additional language pairs remain unverified; no paid provider was called.

## YouTube player connection and recovery (2026-12-17)

- Explicit connecting, connected and unavailable states for the imported player; replay waits for readiness, while sentence navigation and study remain available without playback. No delayed seek is queued for a failed connection. Retry reconnects only the player, preserves the selected sentence and ignores stale callbacks. An optional timestamped external link is available on failure.
- 84 Node tests, lint, Next typegen, typecheck, build and diff check passed. [Chromium candidate run](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50209663822) verified the simulated iframe callback lifecycle, clock-driven cue highlighting, seek/replay, error, keyboard retry, stale callbacks and saved lesson reopen at 390px/dark and 1280px/light with reduced motion. The same run imported the three real NASA captions (82/41/42 cues), not mocked. Actual YouTube audio/video playback, arbitrary caption access and other language pairs remain unverified. No new paid API.

## Restored NASA publisher-caption import (2026-12-17)

- NASA SVS moved to its new science.nasa.gov site on December 16; the prior production smoke test returned 502 twice. Updated the three exact publisher catalog entries to their official migrated asset links and added bounded, validated VTT-to-SRT recovery, without redirect following or third-party billing.
- 84/84 Node tests, lint, type generation, typecheck, production build and diff check passed. [Live-source Chromium candidate run](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50201046392) imported 82, 41 and 42 timed English cues for the three videos, reloaded and reopened the cached lessons at mobile/desktop widths. Embedded video identity verified, not actual playback. No arbitrary YouTube coverage claim.

## YouTube fallback with user-provided subtitles (2026-12-17)

- When automatic preparation fails, retain the exact selected video and offer a local SRT/VTT upload with explicit provenance and chosen language, instead of forcing a separate transcript-only lesson. Invalid files stay on the form; successful import opens the video with timed cues, persists the lesson and reuses it on later paste. The local media picker accepts audio as well.
- All 80 Node tests, lint, Next type generation, TypeScript, build and diff check passed; [Chromium fixture workflow](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50192578472) verified the recovery, rejected file retry, reload and duplicate request avoidance on mobile and desktop. The browser regression is available in `tests/browser-youtube-fallback.mjs` (install Playwright locally separately to run it). This is not a live YouTube caption-provider test; no new paid API enabled.
- Prior deployment of clock correction was subsequently verified in [production Chromium run](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50145707588).

## English–Vietnamese subtitle correction (2026-12-17)

- Generalized the previous train-specific clock repair to explicit rejected clock times, including the newly reproduced truncated 8:30 bus cue; correct existing output is preserved and unsafe repairs are declined. Recovery now also precedes IndexedDB cache validation.
- Ran OptimaMT q8 comparison of times, weights, negation and contextual wording. Weight paraphrases did not generalize and were not enabled. Earlier Chromium lesson flow confirmed the telescope and train references; additional production verification is required for this revision.
- Full Node suite: 77/77 passing from repository test sources and dependencies retrieved at the current main revision. Live browser and deployment checks are separate; no new paid service.

## Technical correction pass (2026-12-10)

- Lesson completion now uses versioned local attempt records with explicit lifecycle states. Incomplete attempts remain resumable; retry creates a new attempt while preserving historical submissions.
- Added attempt lifecycle helpers and regression coverage for incomplete submission rejection and retry isolation.
- Daily News publication validation now requires both language and subject quiz domains, structured adaptation/redistribution rights, attribution, reviewer identity, review date, and content version.
- Remote AI remains disabled by default and, if explicitly enabled, requires a trusted proxy and internal bearer token; Origin is not authentication.
- Sync preview rejects cross-lesson records and invalid timestamps before merge.
- Current working tree includes 38 independently curated draft lessons, 304 vocabulary entries, and 304 lesson-specific exercises. All remain pending review.

## Master product execution follow-up (2026-12-10)

- Added `/content-review`, a local-only maintainer workflow that displays publication-gate failures, records reviewer notes and reject/withdraw decisions, and disables approval while rights/source/reviewer requirements are incomplete.
- Added an optional Personal Teacher diagnostic with three original questions. It stores answers locally, reports a limited-confidence observed level, and updates recommendations without claiming CEFR certification.
- Added activity-based dashboard momentum: XP, achievements, and streak are derived from non-sample review/session records only.
- Added a production-only PWA manifest and same-origin shell service worker. It does not cache user data, media, or model weights; complete offline lesson/media coverage remains unverified.
- Strengthened Daily News publication validation so status/source/date alone cannot publish an incomplete item; rights, level-specific English, Vietnamese explanation, vocabulary, and quiz fields are required.
- Latest verified commit: `f2237d4`; `main` is synchronized with `origin/main`.

## Open-source foundation Phase 1 (2026-12-10)

- Added documented Dual Mastery content contracts in `src/lib/content/types.ts` and JSON Schema in `docs/schemas/content-model.schema.json`.
- Added deterministic Copyright Guard publication gates for source URLs, rights statements, attribution, reviewer approval, and approved status. AI-generated suggestions cannot satisfy legal clearance.
- Added an unpublished original Clean Energy prototype with separate language/subject objectives and response-derived assessment evidence. No mastery percentage is fabricated and the prototype remains pending review.
- Added product, system architecture, content, copyright, roadmap, zero-budget, security, conduct, and dependency-license documentation. Existing video-learning and extension functionality was preserved.
- Added four content foundation tests; the full suite now passes 38/38.

## Extension learning workspace corrective milestone (2026-12-09)

- The YouTube extension panel now mounts as a layout item inside the watch-page columns rather than as a fixed floating widget. It reserves a desktop 360–440px learning column, stacks below the player at narrower widths, and restores the native YouTube inline styles when closed or disabled.
- Added an isolated subtitle overlay attached to the native player. It keeps the original caption visible while local translation is pending, renders the Vietnamese result only for the matching active cue, and clears stale results on seek/video changes.
- Live-caption scheduling is bounded to the active request plus one latest pending cue; duplicate requests are not sent while a cue is in flight, and stale translation results are rejected.
- The MV3 extension now includes an extension-owned offscreen translation runtime. The Transformers.js web runtime is bundled locally (runtime only; no model weights), downloads `OptimaMT/en-vi` only after the popup's explicit install action, uses browser cache, and returns honest not-installed/failed states without requiring an open localhost lesson.
- The local ONNX WASM execution pair is bundled at approximately 27.1 MiB (`.mjs` + `.wasm`); the approved 109.530159 MiB model/tokenizer subset is still downloaded on demand and is not committed.
- Added `offscreen` permission, narrow model-host permissions, model progress state, and popup status/install controls. Website synchronization remains optional for this translation path.

### Corrective verification

- Extension JavaScript syntax checks passed for background, popup, offscreen, panel, and YouTube content scripts.
- `npm.cmd test`: 34 passed, 0 failed, including panel activation/cleanup, docked-layout/subtitle-overlay source checks, bounded translation scheduling, and offscreen-runtime checks.
- `npm.cmd run lint`: passed; the vendored Transformers.js runtime is explicitly ignored because it is generated third-party minified code.
- `npx.cmd tsc --noEmit --incremental false`: passed.
- `npm.cmd run build`: passed with Next.js 16.5.0.
- `git diff --check`: passed; only normal LF/CRLF conversion warnings were emitted.
- Live extension installation and rendered bounding-box screenshots were not reproducible in the integrated browser because it cannot load the unpacked Chrome extension and the supplied YouTube playback is blocked by the environment's AV1 codec failure. The docked layout, overlay, scheduling, and runtime wiring therefore remain source/fixture verified here, not claimed as live YouTube verified.

## Implemented and verified

- Guest entry and the main learning, vocabulary, review, history, dashboard, and settings routes are available without authentication.
- The learning screen exposes six tools: Translate, Explain, Vocabulary, Grammar, Sentence Structure, and Expression.
- AI Tutor defaults to a deterministic local provider. It makes no external AI request and labels unavailable language-specific output honestly. The remote API route is opt-in and budget-gated.
- Local subtitle parsing supports SRT and VTT, including multiline text, Unicode, overlaps, malformed timestamps, and VTT timestamps without an hour component.
- Local video and subtitle import controls, cue display, cue seeking, and browser video playback wiring are implemented; actual playback depends on a usable local media file and browser permissions.
- Imported subtitle cue selection now feeds the selected sentence into the learning tools, and browser decode failures are shown as explicit errors.
- Local video validation now rejects unsupported, empty, and oversized files; the player exposes loading/error status, progress seeking, sentence navigation, and replay controls around the native media controls.
- Persistence retains localStorage compatibility while adding IndexedDB schema/helpers and migration journaling for the core records.
- Sample vocabulary/history records are marked and excluded from user dashboard totals. Dashboard and history metrics derive from recorded sessions, saved vocabulary, and dated activity.
- Review events, session timestamps, streak calculation, settings language roles, and versioned JSON export/import are implemented.
- Saved sentences now have their own local-first persistence key/IndexedDB binding, export/import coverage, save/delete controls, and a vocabulary notebook view.
- Practice answers now save a local result record with selected answer, correctness, question index, sentence, and timestamp.
- Saved sentence review now records a local review timestamp and count in the Review route.
- A deterministic SM-2-inspired scheduler now shares review state and history between vocabulary and saved sentences; the unified Review queue exposes new, due, overdue, upcoming, and mastered-aware status calculations with Again/Hard/Good/Easy ratings.
- Dashboard metrics now derive reviews today, recall rate, review streak, due counts, and daily-goal progress from stored review events and item state. The daily review target is configurable locally and included in export/import.
- Vocabulary supports review-status filtering plus recent, oldest, next-review, and review-count sorting. Saved sentences support search, status filtering, date/next-review sorting, and confirmation before deletion.
- The approved cat mascot is implemented as a reusable SVG component for the Home hero, journey card, sidebar encouragement, and review empty state. It keeps the same proportions and blue/purple headphone palette in both themes.
- A root ThemeProvider now applies Light, Dark, or System preference consistently to landing, auth, dashboard, Learn, vocabulary, review, history, and settings routes. The sidebar toggle and Settings controls persist the choice without changing learning data.
- Learn now has a compact workspace header and Focus mode control; Focus mode hides nonessential import/title panels while preserving video, transcript, subtitle controls, and the six learning tools.
- Learn layout now uses a video-first `minmax(0, 1.7fr) / minmax(320px, .9fr)` desktop grid, a dedicated readable transcript below the player, and a stack breakpoint at 1180px. The player uses a real 16:9 aspect ratio and was measured without horizontal overflow at 1440, 1024, 850, and 390px viewports.
- The test script targets the explicit Node test file to avoid the previous directory-discovery hang.
- Learn is now split into a focused Learning Library at `/learn` and a dedicated lesson workspace at `/learn/[lessonId]`. The library owns YouTube/local video/SRT-VTT lesson creation, language selection, search, and continue/open actions; the workspace owns playback, transcript selection, sentence learning, and the existing tools.
- Lesson metadata is persisted locally under a versioned lesson key. YouTube lesson metadata survives reload; local video Blobs and imported subtitle cues are persisted in IndexedDB `media_assets`, while fresh object URLs are recreated after reload. The workspace keeps re-import controls for storage failures or quota limits.
- YouTube source validation now accepts watch, youtu.be, shorts, embed, live, mobile, and no-cookie URL shapes, rejects unsupported protocols/hosts, and normalizes accepted IDs to a safe embed URL.
- Imported YouTube iframes and local videos now have explicit responsive 16:9 styling; the previous browser-default iframe size could make the video appear missing or tiny.
- Learning Library persistence now uses the existing hydration-safe persistent-state hook, preventing server/client lesson-list mismatches after a YouTube lesson is created.
- Real lesson workspaces now isolate demo content completely. Demo scene/transcript remains only for the explicit sample lesson; YouTube/local lessons use their actual media and imported cues, or an honest no-subtitles state.
- Workspace controls now show My Lessons, lesson title, source/language summary, Focus Mode, and a compact YouTube source menu instead of exposing the raw URL above the player.
- Imported transcript cues now synchronize selection with local-video playback, support optional auto-scroll with a manual browsing pause, and local lesson playback records a deduplicated learning session.
- The six workspace tools consume the selected cue and surrounding lesson transcript; deterministic local mode supports vocabulary extraction and sentence practice, while translation, grammar, structure, and expression explicitly report unavailable capabilities instead of showing unrelated demo explanations.
- The shared `linguaflow-rule-engine/1` now performs real English tokenization, conservative vocabulary/POS hints, verified surface grammar patterns, transparent clause heuristics, a conservative expression lexicon, and sentence-derived practice for non-demo sentences. Unsupported languages and unrecognized patterns remain explicit.
- Imported subtitle cues and local video Blobs now persist through the existing IndexedDB `media_assets` store; object URLs are recreated after reload and are never stored directly.
- The local analysis request now carries lesson ID, cue/sentence ID, selected sentence, surrounding transcript, source language, target language, and explanation language. Vocabulary extraction and deterministic practice consume that request; unsupported translation, grammar, structure, and expression capabilities are labeled unavailable rather than fabricated.
- Saved sentences and vocabulary created from a real cue retain lesson/source cue context. The workspace exposes exactly six learning tools: Translate, Vocabulary, Grammar, Sentence Structure, Expression, and Practice.
- The verified language-pack registry records the first English→Vietnamese ONNX pack (`OptimaMT/en-vi`), revision, CC-BY-4.0 license, runtime options, required quantized inference files (109.530159 MiB recorded subset), memory estimate, and lifecycle metadata. The pack is now downloaded only after explicit user consent.

## Verification completed in this checkout

### Local translation milestone (2026-12-09)

- Founder-approved `OptimaMT/en-vi` now runs real q8 inference through Transformers.js/ONNX Runtime after explicit consent. The recorded download subset is 109.530159 MiB; model weights remain outside Git.
- `npm.cmd run benchmark:translation` completed 20 new English sentences: cold start 5,642 ms and average warm inference 226 ms. The benchmark emitted the upstream MarianTokenizer warning; several outputs show known quality limitations and are not treated as authoritative.
- Real subtitle cues can be translated on demand into persisted translated cues without changing original SRT/VTT data. Original, translated, bilingual, and off modes are wired to the workspace. Translation cache and pack state use IndexedDB; Settings can remove local Transformers.js/app caches.
- A separate Manifest V3 caption-bridge PoC exists under `browser-extension/`. It reads only captions visibly rendered as `.ytp-caption-segment`, relays them through a service worker to an open local Learn route, and feeds the existing sentence engine. No hidden caption endpoint, network interception, cookie, audio/video download, or broad host permission is used.
- Local automatic transcription now uses the approved q8 `Xenova/whisper-tiny` multilingual pack. Browser audio is decoded with Web Audio, resampled/downmixed to 16 kHz mono, converted to timestamped cues, persisted with the lesson, and exportable as SRT or VTT. Generation requires explicit consent and never runs for YouTube media.
- `npm.cmd run benchmark:transcription` ran real inference on the public JFK WAV fixture: exact reference sentence recovered in one timestamped cue `[0, 11]` seconds; model initialization 1,021 ms and inference 1,029 ms in the cached Node run.

- `npm.cmd run lint` — passed.
- `npx.cmd tsc --noEmit --incremental false` — passed.
- `npm.cmd run build` — passed with Next.js 16.5.0.
- `npm.cmd test` — passed: 25 tests, 25 passed, 0 failed, including subtitle/media, scheduler/metrics, URL validation, sentence-driven local analysis, and language-pack registry tests.
- `git diff --check` — no whitespace errors; Git emitted only LF/CRLF conversion warnings.
- Browser smoke verification confirmed guest access, all main pages, SRT/VTT chooser import, cue selection, all seven visible learning actions, local deterministic AI messaging, invalid subtitle/video errors, Chinese language selection, refresh persistence, export/import confirmation, and a 390px responsive viewport without horizontal overflow. A public MDN MP4 was loaded through the file input in browser memory and verified for metadata, muted play/pause, seek, replay, progress control, active-cue synchronization, and click-to-seek.
- The split Learn routes were browser-checked at 1440, 1024, 850, and 390px: both `/learn` and `/learn/consistency` rendered without horizontal overflow; the workspace stage measured 1.78:1 at every viewport; transcript seeking, Grammar tool selection, and light-theme persistence after reload were confirmed.
- YouTube regression coverage now includes 19 passing tests, including `/live`, `/shorts`, `/embed`, `youtu.be`, invalid host/protocol, and malformed URL cases. The supplied `youtu.be/VcjEJScs-Rg` was imported in the browser and rendered an iframe at 1.78:1.
- Browser subtitle smoke verification imported an SRT fixture, displayed both cues, selected a cue, and propagated its sentence into the tutor/tools panel.
- Direct browser verification of `https://www.youtube.com/watch?v=VcjEJScs-Rg` reported `Subtitles/closed captions unavailable`, zero visible caption segments, and an AV1 codec playback error in this environment. The extension therefore correctly receives no cue for this video; user-provided SRT/VTT and local media remain the honest fallbacks.

Additional verification for the learning workspace cleanup: the supplied YouTube lesson has no demo scene, demo transcript, raw URL, or unrelated sample sentence; the no-subtitles empty state appears until SRT/VTT import. After SRT import, both cues render and the selected cue becomes the tutor sentence. The explicit demo lesson remains functional and isolated. Responsive checks at 1440, 1280, 1024, 850, 768, and 390px reported no horizontal overflow. Screenshots were captured for the cleaned real workspace and isolated demo workspace.

## Partially implemented or not verified

- The default lesson catalog remains sample content; this task did not redesign or add lesson features.
- Full close/reopen browser verification for local Blob restoration and storage quota recovery remains pending; the implementation now persists local Blobs and cues in IndexedDB and browser reload restoration is verified.
- The supplied YouTube video could not be confirmed as playable in this browser because YouTube reported `html5.missingapi::nocodecs`; the embed request itself succeeded and the iframe was correctly sized. This is kept separate from the application’s URL/parser/layout behavior.
- Audio autoplay with sound is subject to browser policy and was blocked until the test muted the video; normal user-initiated/native playback remains the supported path. Private user media and browser-restart persistence were not tested.
- Browser-restart persistence and the dedicated IndexedDB review_items repository remain unverified. The unified queue, local review state, dashboard metrics, and local daily target are verified by implementation/tests; browser-level dashboard interaction was smoke-tested after this change.
- Cloud sync, authentication end-to-end behavior, and Supabase production/RLS verification remain unverified and were not changed.
- Automated browser coverage and two-user Supabase RLS tests are not present.

## Next step

The next highest-value phase is browser restart/quota testing for generated media and model caches, then safe worker-based transcription for longer media. Extension production hardening requires explicit connection UX, nonce validation, privacy disclosure, and a legal/policy review before any store publication.

## Critical feasibility research (2026-12-09)

- Researched official Chrome MV3 content-script/permission guidance, Chrome Web Store Limited Use/privacy requirements, YouTube Terms/API/Captions API, Netflix Terms, Creative Commons, and OSI licensing. Findings and source links are recorded in [`docs/BROWSER-EXTENSION-FEASIBILITY.md`](docs/BROWSER-EXTENSION-FEASIBILITY.md).
- Compared public product behavior and disclosed documentation for Language Reactor, Immersive Translate, and Migaku, plus open-source `subtwin`, `DualSubs`, and `glossa`. Their public behavior demonstrates feasible extension patterns but does not prove proprietary internals or legal authorization for LinguaFlow.
- Architecture recommendation: retain local-first Website + Local Media/AI as the reliable core; keep an optional MV3 visible-caption bridge as a narrow adapter; pursue creator partnerships or authorized API access for reliable third-party captions. Do not promise transcript acquisition for every YouTube/Netflix video.
- Real POC check for `VcjEJScs-Rg`: title loaded, but this browser reported an AV1 codec error, `Subtitles/closed captions unavailable`, and zero visible caption segments. No transcript was fabricated or forwarded. This is an environment/session result, not proof that the video has no captions universally.
- No application feature code was changed in this research milestone; existing website behavior and user data were preserved. Repository was clean and synchronized with `origin/main` at `204fe59` before the documentation update.

## Functional extension MVP and adaptive subtitles (2026-12-09)

- The MV3 extension now has an explicit enable/disable control in its popup, caption availability status, duplicate suppression keyed by video/text/time, playback timestamp/state events, seek/pause/end handling, and video-change detection. It still requests only `storage` and narrow YouTube/local-Learn host patterns.
- The local website bridge now performs a connection handshake, validates the connection ID/origin/source/video ID, exposes honest connected/no-caption/disabled states, and feeds real visible cues into the existing selected-sentence and local language-tool flow.
- When the local English→Vietnamese pack is already ready, translated/bilingual subtitle modes request real local inference for newly received extension cues; no model is downloaded automatically and no external inference service is used.
- Added `Adaptive` subtitle mode. It highlights terms not present in the user's non-sample saved vocabulary and reports `Unknown` when there is not enough learner data; it does not invent proficiency/mastery scores or demo explanations.
- Added unpacked-extension installation and Founder smoke-test instructions to [`browser-extension/README.md`](browser-extension/README.md).

### Verification status

- `npm.cmd test`: 27 passed, 0 failed.
- `npm.cmd run lint`: passed with no lint errors or warnings after the hook refactor.
- `npx.cmd tsc --noEmit --incremental false`: passed.
- `npm.cmd run build`: passed.
- Extension JavaScript `node --check` and manifest JSON parsing: passed.
- Browser reload of the real YouTube lesson: page renders without the previous `savedWords` runtime error; the honest no-subtitles state and bridge-disconnected state are visible.
- Live checks of the supplied video and an additional public YouTube video in the integrated browser remain blocked by the browser's AV1 `html5.missingapi::nocodecs` error (`readyState: 0` and no visible captions). The extension was not installed in this integrated browser, so live extension-to-site handoff is prepared and unit-tested but not claimed as browser-verified here.

## YouTube learning interface MVP (2026-12-09)

- Added an isolated Shadow DOM learning panel to the MV3 YouTube content script. It has enable/disable cleanup, source/target language controls, live visible-caption transcript, active-cue highlighting, timestamp seeking, Original/Translated/Bilingual/Off modes, sentence selection, and capability-aware tabs.
- Added a pure caption state module with duplicate suppression, active playback-cue calculation, and reset-on-video-change behavior. This avoids caption-driven website remounts and is covered by extension runtime regression tests.
- Added a narrow optional translation bridge: the panel requests the existing website-owned OptimaMT local engine only when a matching localhost lesson is connected. Without that bridge, the UI reports translation unavailable instead of fabricating output or loading another model.
- Popup now controls enable/disable and subtitle mode. Background routing tracks the YouTube and localhost lesson tabs separately and returns an explicit error when translation is requested without a connected lesson.
- `npm.cmd test` now includes extension runtime tests; the suite passed 30/30. Extension JavaScript syntax checks, lint, TypeScript, and production build passed.
- Real OptimaMT benchmark was rerun: cold start 5,715 ms, average warm inference 230 ms. Known quality limitations remain (for example the model output for `I should have studied harder.` is literal and less natural than a human revision).

### Verification limits

- The panel/state behavior is verified by controlled code tests; the integrated YouTube panel was not live-installed in the integrated browser.
- The Founder-provided YouTube video remains unplayable in this environment (`html5.missingapi::nocodecs`, playback fixed at 0:00, zero `.ytp-caption-segment` nodes), so live caption arrival, YouTube pause/seek, and live panel rendering remain unverified here. Founder Chrome Windows has reported visible transcript text, which is not independently reproduced by this environment.
- No additional localhost port, model, paid API, hidden caption endpoint, media download, or DRM bypass was introduced.

## Extension panel activation fix (2026-12-09)

- Fixed the popup action: `Open learning panel` now sends `OPEN_PANEL` to the active YouTube tab through the service worker and closes the popup after a successful response. It no longer navigates to localhost. `Open LinguaFlow website` is a separate action.
- Added content-script activation lifecycle: the Shadow DOM panel is mounted only on explicit activation, can be hidden and reopened, and is fully destroyed with extension disable. Activation errors are returned to the popup.
- Added regression coverage for popup → background → content activation, repeated hide/show, and the existing caption/listener stability behavior.
- Fixture-level verification passed; live YouTube panel activation still requires the unpacked extension in Chrome/Edge because the integrated browser cannot install the extension.

## Extension panel sizing and translation latency optimization (2026-12-09)

- Expanded the Shadow DOM YouTube panel from 360px to 440px on desktop (capped by viewport width), increased transcript readability, and added independent transcript scrolling/max-height so the panel remains beside the player without covering native controls.
- Translation now uses a memory cache layered over IndexedDB, in-flight request deduplication keyed by model/language/sentence, and a FIFO inference queue. This prevents repeated caption requests and concurrent model calls while preserving stale-result rejection in the panel/website bridge.
- Extension bridge translation now requires the existing local pack to be `ready`; it does not silently trigger a model download from a caption event.
- Real benchmark after optimization: OptimaMT/en-vi q8 cold start `5,636 ms`, average warm inference `223 ms` (previous recorded run: `5,715 ms` cold, `230 ms` warm). Cold start remains dominated by model initialization; the main improvement is duplicate/concurrent request control and cache hits.
- Verification: 33 tests passed, lint, TypeScript, production build, extension syntax checks, and `git diff --check` passed. Production website reload at `http://localhost:3000/` had no browser errors.

## Critical incident corrective fix (2026-12-09)

- Confirmed website root cause: the real-lesson `MediaImportPanel` React key included `lessonRuntime.cues.length`. Each incoming extension caption changed that key, forcing the entire panel to unmount and remount. This reset the bridge connection, player/transcript state, and produced the reported flicker and unusable caption workflow.
- Corrected the key so it changes only when the lesson identity or persisted local-video object URL changes; incoming cues now update the existing workspace without remounting it.
- Confirmed extension root cause: YouTube video listeners were removed with newly-created callback functions, so the original listeners remained attached when YouTube replaced its video element. Cleanup now retains and removes the exact listener references.
- Post-fix automated verification: 27 tests passed, lint passed, TypeScript passed, production build passed, extension JavaScript syntax check passed, and `git diff --check` reported no whitespace errors.
- Post-fix production runtime verification recorded 120 seconds of stable workspace state, a clean reload with no page errors, and successful navigation through Home, Dashboard, Learning Library, Settings, and Learning Workspace. Integrated-browser live YouTube playback remains blocked by the environment's AV1 codec error, and the unpacked extension was not installed there; live extension handoff is therefore not claimed as verified.

## Open-source Dual Mastery foundation (2026-12-10)

- Added the authoritative product specification and master status tracker. The old video-learning specification and roadmap are explicitly retained as legacy references.
- Added local-first Academy routes: `/academy`, `/academy/[courseId]`, and `/academy/[courseId]/[lessonId]`. The catalog contains 30 original draft lessons across Technology, Business, and Science, each with separate language and subject objectives and exercises.
- Added answer-derived separate Language Score and Subject Score, local lesson progress, a practical reflection field, and clear draft/pending-review labeling. Scores are evidence for the submitted exercises, not overall mastery claims.
- Added `/daily` and `/teacher` routes using the same catalog, with transparent draft policy and locally persisted profile preferences.
- Added content registry, deterministic publication gate, IndexedDB progress repository, and consent-aware sync preview/merge. No network sync, paid service, production database, or user-data reset was performed.
- Added required open-source, copyright, security, deployment, content inventory, performance, test, founder guide, and limitations reports under `docs/reports/`.

### Verification for this milestone

- `npm.cmd test`: **41 passed, 0 failed**.
- `npm.cmd run lint`: **passed with 0 errors and 0 warnings** after removing an unused import.
- `npx.cmd tsc --noEmit --incremental false`: **passed**.
- `npm.cmd run build`: **passed** with Next.js 16.5.0 after fixing dynamic Academy route Suspense boundaries and moving Daily Knowledge date access into `useEffect`.
- `git diff --check`: **passed**; Git reported only normal LF/CRLF conversion warnings.

### Remaining boundary

- The Academy seed catalog is intentionally pending review and is not published.
- A maintainer review UI, full adaptive scheduler, verified source curation, and cloud sync remain incomplete.
- No GitHub push was performed automatically; the checkout is ready for Founder review and an explicit commit/push decision.

## Curriculum systems and premium UX foundation (2026-12-10)

- Extended content contracts with CEFR `A0`–`C2`, four learning systems (`General English`, `Professional English`, `World Knowledge`, `Daily News`), course availability, and career tags.
- Expanded the Founder Preview catalog to 57 original draft records. General English now spans A0–C2, with five draft lessons each at A0, A1, and A2; Technology/Cybersecurity, Business, and Science inventories remain available. All remain pending review and are not published.
- Replaced subject-based lesson URL heuristics with catalog course/lesson relationship helpers, and added route regression coverage for direct General English B1–C2, Finance, and Healthcare lesson links.
- Added a Next.js 16 `src/proxy.ts` local-host boundary for draft preview surfaces; non-local requests receive a no-store 404 rather than exposing pending content.
- Added an honest lesson language-toolkit surface that renders structured editorial fields when present and explicitly reports when grammar, pronunciation, vocabulary, or real-world application enrichment is still pending.
- Added explicit Coming Soon curriculum metadata for IT, Cybersecurity, AI, Business, Finance, Healthcare, Science, History, Law, Engineering, Travel, Academic English, Psychology, Culture, Daily Life, and Career Development. No empty course is presented as ready.
- Added a Daily News draft queue contract with source URL, event/update dates, rights note, level text, Vietnamese explanation, vocabulary, grammar, Dual Mastery quiz, and Why Does It Matter fields. The current queue intentionally has no published news until verification and human review.
- Expanded Personal Teacher preferences to level, occupation, interests, goal, subject, and daily minutes; recommendations filter real local lessons and remain transparent rather than claiming unsupported mastery.
- Added responsive system cards, CEFR chips, curriculum tags, editorial empty state, and reduced-motion rules without changing video-learning or extension behavior.
- Added `docs/DESIGN-SYSTEM.md` and `docs/reports/UI-UX-AUDIT.md`; updated `AGENTS.md` to require both functional and UI/UX verification.

### Verification

- `npm.cmd test`: **43 passed, 0 failed**.
- `npm.cmd run lint`: **passed**, no lint errors/warnings.
- `npx.cmd tsc --noEmit --incremental false`: **passed**.
- `npm.cmd run build`: **passed**, all existing and new routes generated.
- `git diff --check`: **passed**; only LF/CRLF conversion warnings.

### Honest limitation

Daily News is implemented as a source-aware, review-gated queue, not as live news publication. No current event is fabricated or copied. A maintainer still needs to provide permitted sources and approve each story before publication. Full viewport/browser matrix evidence for the premium UI remains pending final manual capture.

## Audit remediation (2026-12-10)

- Replaced broad PWA response caching with an explicit public-shell allowlist in `public/sw.js` and `public/sw-policy.js`. API/auth/private responses, media, model weights, credential-bearing URLs, and non-navigation offline responses are excluded; cleanup is namespace-scoped.
- Separated local content review into pre-review validation, explicit human decision, and post-review publication validation in `src/lib/content/review-workflow.ts`. Reviewer labels are not treated as authorization and invalid/stale transitions are blocked.
- Replaced the three-question teacher check with a stratified A0-C2 bank covering grammar, vocabulary, and reading, plus honest guided listening/writing/speaking prompts. Untested learners have insufficient evidence rather than an invented A0 result.
- Added Daily News source intake, structured rights metadata, date consistency checks, reviewer/version fields, content completeness checks, and a non-publishing discovery pipeline in `src/lib/news/daily-news.ts`.
- Added [docs/reports/REQUIREMENT-TRACEABILITY.md](docs/reports/REQUIREMENT-TRACEABILITY.md); it records implementation, automated evidence, browser evidence, status, and remaining work without marking unverified work complete.

### Remediation verification

- `npm.cmd test`: **50 passed, 0 failed**.
- `npm.cmd run lint`: **passed**.
- `npx.cmd tsc --noEmit --incremental false`: **passed**.
- Production build passed. Browser production verification confirmed an active service worker and a namespace-scoped shell cache. Integrated browser offline navigation and `fetch('/dashboard')` still returned `ERR_INTERNET_DISCONNECTED`, so offline support remains unverified/blocked in this automation environment.

## Product-first remediation (2026-12-11)

- Reworked diagnostic placement to use two independent scored questions at every A0-C2 level and a highest-fully-evidenced progression rule. Full correctness can reach C2; failed or inconsistent evidence never receives an unsupported higher level. Added regression coverage for full correct, full wrong, blank, invalid IDs, and stopped progression.
- Hardened PWA behavior further: only the public root shell and manifest are pre-cached with `credentials: omit`; dashboard/personalized HTML is not pre-cached or runtime-cached. Navigation fallback may use the public root shell but never writes personalized navigation to cache.
- Added `/preview` Founder Preview Mode with search, level and subject filters, pending-review labels, and direct access to real draft lessons without changing publication status.
- Personal Teacher recommendation order now uses profile keywords and unfinished local Academy history, while retaining transparent local-only limitations.
- Split the requirement matrix into individual M1-M7 and P0/P1 requirement IDs with separate implementation, test, browser evidence, status, and remaining-work fields.

### Product-first verification

- `npm.cmd test`: **52 passed, 0 failed**.
- `npm.cmd run lint`: **passed**.
- `npx.cmd tsc --noEmit --incremental false`: **passed**.
- `npm.cmd run build`: **passed**, including `/preview`.
- `npm.cmd run build:extension`: **passed**.
- `git diff --check`: **passed** with normal line-ending warnings only.
- Browser: `/preview`, `/teacher`, and a draft lesson rendered on localhost:3000. Founder Preview navigation and filters were exercised; preview had no horizontal overflow at 360, 768, and 1440px in the browser check. Dark mode toggle changed to Light mode. Offline remains blocked in integrated automation and is not claimed complete.

## Offline connection notice

- Supported routes show a dedicated offline notice with a retry link when navigation fails. User-specific pages and API responses are excluded from the service worker cache. Previously fetched public static assets can be served from that cache during a network failure.
- The service worker regression test exercises install, disconnection, asset reuse, sensitive-request exclusions, and recovery. Production Chrome verification remains pending.

## Daily News publication feed

- The public route renders approved news from the publication validator and shows an empty state while the queue awaits review. Daily Knowledge links resolve from the published catalog. Drafts stay in the editorial queue.
- Added a historical A2/B1 lesson on the 2024 New Jersey earthquake with Vietnamese explanation, source and attribution, vocabulary, grammar, and a short practice quiz. Its status is pending review.
- The production Webpack build passed with a local font fixture because the environment could not reach Google Fonts. The project's font configuration is unchanged.

Subtitle translation validates the sequence of clock times. If the model swaps two times, playback keeps the original subtitle and continues translating subsequent cues.
