# LinguaFlow learning data architecture

Updated: 2026-12-09

## Current local-first records

| Record | Browser key | IndexedDB store | Review state |
|---|---|---|---|
| Vocabulary | linguaflow:vocabulary | vocabulary | reviewState on each non-sample item |
| Saved sentence | linguaflow:saved-sentences | saved_sentences | reviewState on each sentence |
| Practice result | linguaflow:practice-results | analysis_results compatibility store | One immutable result per submitted question |
| Review event | linguaflow:review-events | localStorage compatibility key | Append-only rating event |
| Settings | linguaflow:settings | user_preferences | No review state |
| Daily goal | linguaflow:daily-goal | settings compatibility store | Daily review target |
| Learning session | linguaflow:history | learning_sessions | Activity, not review scheduling |
| Language pack state | language pack ID | language_packs | Install/runtime/progress/error metadata only; model weights are not exported |

Sample vocabulary and history entries are excluded from user review/activity queues.

## UI theme and mascot boundary

Theme preference is stored with local settings as `Light`, `Dark`, or `System`. The root client provider resolves the system media preference after hydration and applies the resolved theme to every route; it does not alter learning records. The cat mascot is a code-owned SVG component, so it has no external image dependency and can be rendered in consistent sizes for hero, navigation, and empty-state contexts.

## Review state

ReviewState is shared by vocabulary and saved sentences. It contains:

- status: new, learning, reviewing, or mastered
- dueAt and lastReviewedAt
- interval and ease factor
- repetitions and review counters
- correct/incorrect counts
- append-only rating history

The pure scheduler is implemented in [src/lib/learning/scheduling.ts](../src/lib/learning/scheduling.ts). It uses a deterministic SM-2-inspired policy:

- Again: 10-minute learning retry and lower ease.
- Hard: one-day minimum interval and lower ease.
- Good: one day for new items, then ease-scaled interval.
- Easy: four days for new items, then ease-scaled interval with an ease bonus.
- Good/Easy items become mastered after a sufficiently long interval.

Due, overdue, new, and upcoming queues are derived from dueAt using an explicitly supplied reference date. No random values or external services are used.

## Export/import

Versioned exports preserve vocabulary, sentences, practice results, settings, history, review events, and the daily review target. Missing newer arrays or goal settings use safe defaults for backward compatibility; invalid application/version/data shapes are rejected before replacement.

## Known migration boundary

Legacy localStorage remains the compatibility mirror. The existing persistence hook migrates records to IndexedDB stores and continues to write the mirror for same-browser compatibility. A future migration can move review state into the dedicated review_items store without changing the domain scheduler.

## Lesson runtime persistence

Translated cue maps are persisted alongside imported cues in `media_assets`; translation results are cached in `ai_cache` using pack ID, model revision, language pair, and source sentence.

Lesson metadata remains in `linguaflow:lessons`. Imported subtitle cues and local video `Blob` data are also written to the existing IndexedDB `media_assets` store under a lesson-runtime record. On a later browser session, the Blob is converted into a fresh object URL; object URLs themselves are never persisted. Storage failures leave the localStorage metadata intact and the UI continues to offer re-import controls. YouTube URLs remain metadata-only and are never downloaded.
