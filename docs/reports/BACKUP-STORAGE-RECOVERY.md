# Interrupted backup import recovery (2026-12-21)

Base c08d051ad003ade53dfeaa9e5aa9fe20faa52023; verified candidate aad6f1206a4917ab5da5436816abf256e4d6f5ac, [CI 50858106486](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50858106486).

## Behavior

- The existing portable backup format is unchanged (optional v1 transcripts; old backup still supported). Import adds an IndexedDB runtime with exact validated lesson metadata identifying that portable restore. If the later lesson-index write fails, an identical backup can attach that exact unchanged transcript on retry, even after reload. Ordinary orphan runtime, existing media, changed cues, cache or differing metadata are not attached or overwritten. No deletion of runtimes or media.
- Explicitly confirmed learning-data replacement writes local snapshots and awaits the transaction across its IndexedDB mirrors and migration markers before success. Synchronous transaction request failure aborts the mirror; caught write/transaction failure rolls back the snapshots written by this attempt. Incomplete/partial storage is reported rather than "Import complete." A successfully restored transcript may remain after the learning-data stage fails; retry skips it. On successful authorized replacement, the old vocabulary/answers/history/settings are replaced as before, not merged. If rollback itself cannot be confirmed, the UI says so. Multi-tab concurrent edits, whole-browser termination midway, genuine disk exhaustion preventing rollback, and arbitrary historical orphan runtimes are not verified; not a cross-storage ACID claim or complete media backup.

## Verified in Chromium

The existing authored pasted-transcript fixture is exported after saving the telescope answer. A fresh browser contains an existing saved answer (both localStorage and mirror), an existing lesson with a sentinel Blob and a colliding orphan runtime. Three separate one-shot injected write failures:
- `Storage.setItem("linguaflow:lessons")` after the new transcript runtime committed. Alert "Import not complete", old answer/data unchanged, incoming metadata absent, matching runtime present. Reload, retry, reload: exactly one new lesson with its original cues.
- `Storage.setItem("linguaflow:saved-sentences")` after transcript restore. Alert, old answer retained in both stores, pending marker restored; new lesson retained. Retry does not duplicate it.
- `IDBObjectStore.put` for the incoming saved answer throws while the mirror transaction is writing. Transaction explicitly aborts (including the prior clear); local snapshots rolled back. Old answer retained in both stores; retry after reload writes the incoming answer durably.
- All three assert successful retry/reload, exact saved answer in the opened lesson, no root overflow, existing lesson/media and orphan Blob/cues unchanged, no orphan metadata attached. Tests inject failures rather than fill device storage; fixtures route external requests away. The regular mobile dark and desktop light reduced-motion backup tests pass (cancel, duplicate, malformed, older v1 and read after reload).

128/128 Node, lint, Next typegen/typecheck, diff, production build and 3 Chromium scripts passed. [Job logs](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50858106486/job/156972373726) include `STORAGE_FAILURE_RECOVERY lesson`, `saved-sentences`, `mirror`. Original eSpeak audio and authored SRT regression actual playback, exact prior two structured translations, timed clip, reload, transcript-only restore and disabled listening pass. Existing saved translation regression actual model inference, manual correction/reload/quiz review and exact answer pass. These are not new live YouTube or ASR checks and no new translation accuracy claim. No added services or costs.

Next: return to primary video learning and contextual translation quality (remaining out-of-rule router, switch, expiry and disconnect cases in MODEL-FACT-AUDIT).
