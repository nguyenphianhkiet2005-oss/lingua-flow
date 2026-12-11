# LinguaFlow Technical Specification

> **Legacy reference.** The authoritative product direction is [MASTER-PRODUCT-SPECIFICATION.md](./MASTER-PRODUCT-SPECIFICATION.md). This document remains useful for existing video-learning implementation details.

**Status:** Proposed target architecture grounded in the current repository audit  
**Date:** 2026-12-09  
**Repository:** D:/LinguaFlow  
**Product tagline:** Learn any language through the videos you love.

> This is a technical specification, not an implementation authorization. Current-state statements are based on the repository inspected on 2026-12-09. Proposed designs are explicitly labeled.

## Table of contents

1. [Scope and product principles](#1-scope-and-product-principles)
2. [Current repository audit](#2-current-repository-audit)
3. [Target architecture](#3-target-architecture)
4. [Local-first IndexedDB architecture](#4-local-first-indexeddb-architecture)
5. [Optional Supabase architecture](#5-optional-supabase-architecture)
6. [Provider-independent AI architecture](#6-provider-independent-ai-architecture)
7. [AI API contracts](#7-ai-api-contracts)
8. [Hybrid video-analysis pipeline](#8-hybrid-video-analysis-pipeline)
9. [Cache architecture](#9-cache-architecture)
10. [Security, privacy, and cost controls](#10-security-privacy-and-cost-controls)
11. [Testing and acceptance strategy](#11-testing-and-acceptance-strategy)
12. [Dependency-aware implementation roadmap](#12-dependency-aware-implementation-roadmap)
13. [Unresolved questions](#13-unresolved-questions)
14. [Glossary](#14-glossary)

## 1. Scope and product principles

LinguaFlow is a local-first, multilingual learning environment built around videos users choose. The primary workflow is:

1. Discover or import a video.
2. Load or import subtitles.
3. Watch with a synchronized transcript.
4. Select a sentence or cue.
5. Use six structured tools: Translation, Vocabulary, Grammar, Sentence Structure, Expression, and Practice.
6. Save vocabulary, sentences, and notes.
7. Review saved knowledge.
8. Track only genuine activity.

LinguaFlow is not a general-purpose chatbot, translation website, dictionary, traditional course, or standalone flashcard product. The tools operate on the selected sentence and video context. The interface must not expose open-ended chat, chat history, or an unrestricted “ask me anything” experience.

### 1.1 Product constraints

- Guest mode is the default and works without Supabase.
- Registration, login, subscriptions, and cloud sync are optional.
- Authentication and cloud synchronization are separate user choices.
- Guest data remains on the device unless the user explicitly exports or syncs it.
- Core learning remains free; the current AI budget is $0/month.
- The default AI provider is deterministic local processing or a mock/demo provider.
- No default path makes a paid external AI request.
- Video/audio bytes and keyframes are not uploaded to Supabase by default.
- Source, target, native, interface, and explanation languages are independent settings.
- Simplified and Traditional Chinese use distinct codes; the architecture supports RTL direction.
- Claims about formats, languages, and AI capabilities require implementation and test evidence.

### 1.2 Language model

| Role | Meaning |
|---|---|
| Interface language | Language used by application chrome and UI translations. |
| Native language | User’s preferred familiar language. |
| Source language | Language of the learning material or source transcript. |
| Target language | Language the learner is studying or the desired learning output. |
| Explanation language | Language used for definitions, grammar, and instructional explanations. |

Use stable BCP-47-like codes internally, such as en, vi, ja, ko, zh-Hans, zh-Hant, and ar. Store display names separately. Do not infer one role from another.

## 2. Current repository audit

### 2.1 Evidence inspected

Inspected [package.json](../package.json), [package-lock.json](../package-lock.json), [next.config.ts](../next.config.ts), [tsconfig.json](../tsconfig.json), [eslint.config.mjs](../eslint.config.mjs), [AGENTS.md](../AGENTS.md), [.env.example](../.env.example), [README.md](../README.md), [DEVELOPMENT-PROGRESS.md](../DEVELOPMENT-PROGRESS.md), [CONTRIBUTING.md](../CONTRIBUTING.md), [docs/supabase-architecture.md](./supabase-architecture.md), [docs/supabase-migration-audit.md](./supabase-migration-audit.md), all route files under [src/app/](../src/app/), [LinguaFlow.tsx](../src/app/LinguaFlow.tsx), [demoData.ts](../src/app/lib/demoData.ts), [usePersistentState.ts](../src/app/lib/usePersistentState.ts), [dataTransfer.ts](../src/app/lib/dataTransfer.ts), AI code under [src/app/api/ai-tutor/](../src/app/api/ai-tutor/) and [src/lib/ai/](../src/lib/ai/), auth/Supabase code under [src/lib/auth/](../src/lib/auth/) and [src/lib/supabase/](../src/lib/supabase/), [src/types/database.ts](../src/types/database.ts), [src/lib/services/learningData.ts](../src/lib/services/learningData.ts), and [supabase/migrations/20261206000000_initial_schema.sql](../supabase/migrations/20261206000000_initial_schema.sql).

No secrets or environment values were read or included.

### 2.2 Current architecture and status

| Area | Current fact | Status |
|---|---|---|
| Frontend | Next.js 16.5 App Router, React 19, TypeScript, Tailwind/Turbopack CSS integration, lucide-react. | Implemented |
| Routes | Landing, dashboard, learn, vocabulary, review, history, settings, auth pages, API/auth routes. | Implemented |
| Guest access | Main learning routes are publicly accessible; auth layout/provider code also exists. | Implemented, not fully verified |
| Persistence | usePersistentState reads/writes three localStorage keys for vocabulary, settings, and history. | Implemented |
| IndexedDB | No IndexedDB repository or object stores found. | Missing |
| Video | /learn renders a labeled visual sample scene and timer-based demo player. | Partially implemented |
| YouTube | No URL parser, embed validation, availability handling, or subtitle acquisition flow. | Missing |
| Local video | No file picker, media-element workflow, object-URL lifecycle, or format errors. | Missing |
| Subtitles | Three hard-coded sample cues and transcript exist. | Partially implemented |
| SRT/VTT | No parser or importer found. | Missing |
| Learning tools | Sample dictionary plus AI Tutor actions for a demo sentence exist. | Partially implemented |
| Six-tool model | Current AI types expose translate, explain, vocabulary, grammar, and practice; Sentence Structure and Expression are not separate current actions. | Partially implemented |
| Vocabulary | Add, search, filter, sort, pronunciation, learned flag, delete, and local persistence. | Implemented for prototype |
| Review | Local vocabulary flashcards exist; review events are not persisted separately. | Partially implemented |
| Dashboard/history | Pages exist and sample records are excluded from real totals; full dated streak derivation is incomplete. | Partially implemented |
| Export/import | Versioned browser JSON export/import with confirmation exists in settings. | Implemented for current localStorage model |
| Authentication | Supabase client/server helpers, actions, route pages, and session components exist. | Scaffolding; external flow not verified |
| Cloud learning data | Typed service contract and SQL migration exist, but current pages do not call the service. | Prepared/planned |
| Supabase RLS | SQL defines policies, ownership checks, and an auth-user profile trigger. No live project verification. | Migration implemented; not verified |
| Real AI budget policy | Current code can call OpenAI when configured, conflicting with the $0/month target. | Requires resolution |
| Automated tests | No test files or test script are present in package scripts. | Missing |

### 2.3 Current routes

| Route | Current behavior | Status |
|---|---|---|
| / | Product landing page with demo messaging and sample features. | Implemented |
| /dashboard | Guest dashboard, recommendations, sample lesson links, local metrics. | Partially implemented |
| /learn | Demo visual player, hard-coded transcript, word selection, local vocabulary save, AI Tutor. | Partially implemented |
| /vocabulary | Local vocabulary CRUD/search/filter/sort/pronunciation. | Implemented for prototype |
| /review | Local flashcard review and in-memory review count. | Partially implemented |
| /history | Local history display and clear control. | Partially implemented |
| /settings | Profile, subtitle/playback/theme settings, five language roles, data transfer. | Partially implemented |
| /login, /signup, /forgot-password, /reset-password | Supabase-oriented auth UI/actions. | Optional scaffolding |
| /api/ai-tutor | Server route for structured tutor actions when OpenAI is configured. | Implemented; budget conflict |
| /auth/confirm | Auth callback route. | Scaffolding |

### 2.4 Current persistence

Current keys are linguaflow:vocabulary, linguaflow:settings, and linguaflow:history. Models use prototype IDs and display dates such as “Today” rather than normalized timestamps. Sample records are marked with isSample, and current dashboard/history views exclude them from real activity totals.

The persistence hook merges new object fields into older saved settings. This prevents missing fields after upgrades but is not a general schema migration system and does not provide IndexedDB transactions, quota recovery, or multi-record atomicity.

### 2.5 Current AI

The tutor route uses the OpenAI SDK and structured actions for translation, explanation, vocabulary, grammar, and practice. It includes request size checks, origin checks, and in-memory rate limiting. Without a configured key it reports an unavailable/configuration state rather than fabricating a result.

This is not the target $0/month default. Until a paid provider is deliberately enabled, the production default must be a local/mock provider and the OpenAI adapter must be disabled by configuration.

### 2.6 Current Supabase

The repository contains lazy browser/server helpers, auth actions, optional protected-layout components, typed database models, a learning-data service interface, and a migration with languages, profiles, videos, subtitles, vocabulary, sessions, progress, flashcard reviews, subscriptions, indexes, ownership triggers, and RLS.

Current pages still use browser-local state. No live Supabase project, OAuth provider, database connection, migration application, or two-user RLS test was verified. The migration is preparation, not evidence that cloud sync exists.

### 2.7 Current tests and documentation

Existing documentation describes a browser-local prototype and optional AI/Supabase setup but does not define the full IndexedDB schema or provider-independent AI contracts. No automated test suite was discovered. Previously recorded checks for this checkout passed: lint, TypeScript, production build, and git diff check. They do not verify subtitle parsing, media playback, auth, RLS, or real AI behavior.

## 3. Target architecture

### 3.1 Overview

~~~mermaid
flowchart TD
    UI[Next.js App Router UI] --> Domain[Domain services and typed use cases]
    Domain --> LocalRepo[IndexedDB local repository]
    Domain --> Importer[Video and subtitle adapters]
    Domain --> AIOrchestrator[AI orchestration service]
    AIOrchestrator --> LocalProvider[Deterministic or mock provider]
    AIOrchestrator --> OptionalProvider[Optional server-side provider]
    Domain --> Sync[Explicit cloud-sync service]
    Sync --> Supabase[Supabase Auth and RLS database]
    LocalRepo --> Export[Versioned export and import]
    Importer --> LocalRepo
    AIOrchestrator --> LocalRepo
~~~

### 3.2 Boundaries

- UI: rendering, interaction, accessibility, routing, and consent prompts.
- Domain services: language-aware use cases, validation, activity recording, and repository orchestration.
- Media adapters: local file selection, browser playback, YouTube embed metadata, and source limitations.
- Subtitle adapters: SRT/VTT parsing, cue normalization, validation, and selection.
- Local repository: IndexedDB persistence for guest data and caches.
- AI orchestrator: provider selection, budget policy, request shaping, validation, caching, and usage accounting.
- Cloud sync: explicit opt-in replication of selected learning records.
- Supabase: authentication, RLS-enforced user-owned data, and minimal metadata.

### 3.3 Domain invariants

1. Every user-created record has a stable ID and owner scope: guest installation locally or authenticated user in cloud.
2. Sample content never contributes to user activity metrics.
3. Subtitle cues preserve original boundaries. Sentence splitting must not invent precise timestamps.
4. Blob URLs are session-only and never persisted.
5. A video URL does not imply permission to download or extract bytes.
6. AI results identify provider mode, model/version, schema version, evidence, and uncertainty.
7. Unavailable or budget-disabled AI is explicit and cannot masquerade as generated output.
8. Cloud sync never starts merely because a guest signs in.

## 4. Local-first IndexedDB architecture

IndexedDB is the proposed primary store for guest learning data. The current application does not use it; this section defines the target migration.

### 4.1 Database identity and versioning

- Database name: linguaflow.
- Database version: integer schema version controlled by migrations.
- Every record includes id, schemaVersion, createdAt, and updatedAt.
- IDs use UUIDv4/UUIDv7 or collision-resistant prefixed IDs generated locally.
- ownerScope is guest:<installationId> for guest data. It is a partitioning/migration boundary, not a security boundary against someone with browser-profile access.
- Upgrade handlers are forward-only and idempotent.
- A migration journal records fromVersion, toVersion, status, counts, errors, and retry metadata.

### 4.2 Object stores and indexes

| Store | Key fields | Required indexes | Relationships |
|---|---|---|---|
| videos | id, ownerScope, sourceType, sourceUrl/providerId, title, durationMs, sourceLanguage, targetLanguage, contentHash, permissionStatus, status, thumbnailRef | ownerScope, sourceType, contentHash, updatedAt, status | Parent of transcripts, assets, analyses, segments, progress, sessions |
| transcripts | id, videoId, ownerScope, language, kind, parser, sourceFileName, sourceHash, cueCount, version, status | videoId, video/language/kind, sourceHash, updatedAt | Parent of cues |
| transcript_cues | id, transcriptId, videoId, cueIndex, startMs, endMs, rawText, normalizedText, lineBreaks, originalBoundary, confidence | transcriptId, transcript/cueIndex, video/startMs | Source for saves and analyses |
| video_analyses | id, videoId, contextHash, transcriptVersion, analysisSchemaVersion, providerMode/version, status, topic, summary, speakers, tone, evidence, uncertainty | video/contextHash, status, providerVersion, updatedAt | Parent of segments/results |
| video_segments | id, videoAnalysisId, videoId, startMs, endMs, title, summary, actions, scenes, culturalReferences, evidence, uncertainty | video/startMs, videoAnalysisId | Belongs to analysis |
| media_assets | id, videoId, ownerScope, kind, mimeType, byteSize, contentHash, temporary, expiresAt, storageRef | video/kind, contentHash, expiresAt | Referenced by analyses |
| analysis_jobs | id, ownerScope, videoId, operation, inputHash, status, attempts, requestedAt, startedAt, completedAt, errorCode | video/status, owner/status, requestedAt | Produces results |
| analysis_results | id, jobId, videoId, cueId, operation, schemaVersion, provider metadata, payload, evidence, uncertainty, status | video/cue/operation, inputHash/operation, providerVersion | Generic validated result envelope |
| sentence_analyses | id, videoId, cueId, sentenceHash, contextHash, targetLanguage, explanationLanguage, proficiency, six-tool payload, evidence, uncertainty | cue/sentenceHash, video/language roles, contextHash | One selected sentence |
| ai_cache | id, cacheKey, ownerScope, scope, inputHash, schemaVersion, provider metadata, resultRef, createdAt, expiresAt | unique cacheKey, owner/scope, expiresAt | References result |
| ai_usage | id, ownerScope, operation, provider metadata, requestedAt, inputUnits, outputUnits, durationMs, status, costClass | owner/requestedAt, owner/operation | Usage ledger |
| vocabulary | id, ownerScope, term, normalizedTerm, language roles, meaning, partOfSpeech, pronunciation, examples, difficulty, sourceCueId, sourceVideoId, tags, learnedAt | owner/normalizedTerm/sourceLanguage, owner/updatedAt, sourceVideoId, learnedAt | References cue/video |
| saved_sentences | id, ownerScope, videoId, cueId, sourceText, translation, language roles, note, tags, savedAt | owner/savedAt, owner/videoId, cueId | Text snapshot survives source deletion |
| learning_sessions | id, ownerScope, videoId, startedAt, endedAt, durationMs, mode, language roles, wordsSaved, exercisesCompleted | owner/startedAt, owner/videoId, mode | Activity record |
| learning_progress | id, ownerScope, videoId, positionMs, completionPercent, lastCueId, lastWatchedAt, completedAt | unique owner/video, owner/lastWatchedAt | Resumable state |
| review_items | id, ownerScope, itemType, vocabularyId or sentenceId, dueAt, intervalDays, ease, repetitions, lapses, lastReviewedAt, lastRating | owner/dueAt, owner/itemType, vocabularyId, sentenceId | Review scheduling |
| user_preferences | singleton id, ownerScope, five language roles, theme, subtitle/playback options, consent flags, syncEnabled | unique ownerScope | Local settings |

### 4.3 Relationships and deletion

- Deleting a video does not delete vocabulary or saved sentences; those receive sourceUnavailable metadata.
- Deleting a transcript deletes cues only after confirmation; saved sentence snapshots survive.
- Temporary assets may be deleted after references are removed or expiry.
- Deleting an analysis invalidates dependent caches but not source data.
- Review items for deleted vocabulary/sentences become archived.
- Sync-enabled deletes write tombstones before physical cleanup.

### 4.4 Transactions

- Import video metadata, transcript metadata, and cues in one transaction per source.
- Save vocabulary and update its review item in one transaction.
- End a session and update progress in one transaction.
- Store an AI result and cache entry in one transaction.
- Export from a consistent read snapshot; if the wrapper cannot provide cross-store snapshot isolation, include an export timestamp and consistency warning.
- UI state never calls IndexedDB directly; repositories return typed results/errors.

### 4.5 Error and recovery policy

Categorize errors as STORAGE_UNAVAILABLE, STORAGE_QUOTA, SCHEMA_UPGRADE_FAILED, CORRUPT_RECORD, NOT_FOUND, and CONFLICT.

On quota failure, preserve existing records, identify the failed operation, and offer export/cache cleanup. On migration failure, retain the old source, record a failed migration journal, retry only the failed batch, and never mark migration complete until verification succeeds.

### 4.6 Safe localStorage migration

1. Read the three current localStorage keys without deleting them.
2. Create a pre-migration export snapshot.
3. Map display dates to timestamps where possible and preserve legacyDateLabel.
4. Preserve arbitrary IDs as legacyId while assigning stable local IDs.
5. Mark seeded records as isSample.
6. Write transformed records in batches with a migration ID.
7. Verify counts, required fields, and references.
8. Write a migration-complete marker only after verification.
9. Keep localStorage until an explicit cleanup action.

Batch failure retries only that batch. Verification failure leaves the source and marks the target incomplete. Export/import must be available before cleanup.

### 4.7 Export and import

An export contains app, formatVersion, exportedAt, owner-scope type, per-store arrays, optional checksums, and a manifest with counts/schema versions. Import validates version, records, timestamps, language codes, and relationships before writing. Default flow is preview then explicit merge/replace. Replace requires confirmation and a recoverable pre-import export. Import never uploads automatically.

## 5. Optional Supabase architecture

This section is proposed. The repository has preliminary SQL, but the target architecture must remain local-first.

### 5.1 Authentication versus synchronization

Authentication answers “who is this user?” Sync answers “should selected local data be copied to that account?” OAuth success must not enable sync. The consent screen states categories, transcript/source-text handling, retention, pause behavior, and export/deletion.

### 5.2 Proposed tables

| Table | Important fields and ownership | Relationships/indexes |
|---|---|---|
| profiles | id = auth.users.id, display name, locale, timestamps; minimal personal data | Owner-only; PK id |
| videos | Minimal metadata, source type/provider ID, title, language roles, duration, status, content hash if permitted | Published catalog or owner draft; status/language/owner indexes |
| transcripts | video, owner, language, kind, permission metadata, hash, version | Owner or explicitly public; video/language/version index |
| video_analyses | video, owner, context hash, schema/provider/model version, payload, evidence, uncertainty | Owner-only by default; video/hash index |
| vocabulary | user, normalized term, language roles, meanings, examples, provenance, learned flags | Owner-only; unique user/language/term |
| saved_sentences | user, video/cue references, text snapshot, translation, note | Owner-only; user/time index |
| learning_sessions | user, video, start/end, duration, mode, language roles, activity counts | Owner-only; user/start index |
| learning_progress | user, video, position, completion, last watched, completed | Unique user/video |
| review_items | user, vocabulary/sentence reference, scheduling fields | Owner-only; user/due index |
| user_preferences | user, five language roles, UI settings, consent, sync setting | One row per user |
| sync_metadata | user, installation, store/record, local/remote revision, tombstone, last sync | Unique user/store/record |

The current migration has many related tables but only three language fields on profiles. It must be reconciled with the five-role model before cloud sync is complete.

### 5.3 RLS and isolation

Enable RLS on every user-owned table. Policies compare ownership to auth.uid(). Derive ownership from the authenticated session, never a UI-supplied user ID. Public catalog rows must be explicitly published and cannot expose private subtitles. Service-role operations, if ever needed, are server-only. Test with two users for all CRUD and cross-user attachment attempts.

### 5.4 Guest-to-account migration

Freeze or queue local writes, export a snapshot, show category counts, let the user choose merge/replace/keep-local, upload only selected categories, resolve duplicates deterministically, record sync metadata/tombstones, and retain local data plus the pre-merge export. Login alone never uploads.

Duplicate rules:

- Vocabulary: normalized term plus source language.
- Saved sentence: source snapshot plus video/cue provenance.
- Progress: newest updatedAt with visible conflict detail.
- Preferences: explicit local/cloud choice.
- Review history: append events rather than last-write-wins.

### 5.5 Deletion

Deletes propagate as tombstones. Account deletion offers export, deletes/anonymizes user rows, removes sync metadata after policy retention, revokes identity through the supported provider, and leaves local data untouched unless separately requested.

## 6. Provider-independent AI architecture

### 6.1 Default policy

At $0/month the default provider is local-deterministic or mock-demo. It may provide parser-derived explanations, templates, and clearly labeled sample output. It makes no network calls. If no deterministic result exists, it returns budget_disabled or unavailable, never fabricated prose.

The existing OpenAI route is an optional adapter candidate, not the default. Enabling it requires owner configuration, visible consent for external processing, request limits, and a hard cost policy.

### 6.2 Conceptual interface

~~~ts
type AIProviderMode = "local-deterministic" | "mock-demo" | "remote";

type AICapabilities = {
  mode: AIProviderMode;
  providerId: string;
  providerVersion: string;
  modelVersion?: string;
  supports: {
    analyzeVideoContext: boolean;
    analyzeSentence: boolean;
    analyzeVisualFrames: boolean;
    transcribeAudio: boolean;
  };
  externalProcessing: boolean;
  paidProcessing: boolean;
};

interface AIProvider {
  capabilities(): AICapabilities;
  analyzeVideoContext(input: VideoContextInput): Promise<AIResult<VideoContextOutput>>;
  analyzeSentence(input: SentenceAnalysisInput): Promise<AIResult<SentenceAnalysisOutput>>;
  analyzeVisualFrames?(input: VisualAnalysisInput): Promise<AIResult<VisualAnalysisOutput>>;
  transcribeAudio?(input: TranscriptionInput): Promise<AIResult<TranscriptionOutput>>;
}
~~~

Adapters translate normalized domain inputs to vendor requests and validate responses back into domain schemas.

### 6.3 Adapter responsibilities

Declare capabilities and external/paid status; enforce input, frame, duration, and token limits; apply timeouts/cancellation; return status, warnings, evidence, and uncertainty; attach provider/model/version metadata; never expose secrets; never fall back from disabled local mode to a paid provider.

AI output separates observed facts, inferences, and unknown information. Speaker names, intentions, cultural references, scenes, and timestamps must not be invented.

### 6.4 Validation

Provider responses are untrusted and validated against versioned JSON schemas. Invalid responses become SCHEMA_INVALID and are not partially rendered as trusted content. Raw payload retention requires an explicit privacy decision.

### 6.5 Current zero-cost language engine decision (2026-12-09)

The current implementation uses `linguaflow-rule-engine/1` as a shared, synchronous local provider for English sentence analysis. It performs Unicode tokenization, conservative vocabulary candidate extraction, lightweight part-of-speech hints, verifiable surface grammar patterns, transparent subject/predicate/clauses heuristics, a deliberately small expression lexicon, and sentence-derived practice. It reports its token count, engine version, limitations, and supported capabilities in every response. It does not claim dictionary definitions, full dependency parsing, idiom coverage, or multilingual grammar support.

Transformers.js with ONNX Runtime Web is a lazy local provider and is never an automatic download. Official documentation confirms browser WASM execution, optional WebGPU execution, quantized dtypes, and browser-local inference. LinguaFlow shows model size, asks for explicit consent, reports progress, caches assets locally, and falls back to honest unavailable states when the user declines or the device lacks a runtime. No model weights are committed to this repository and no transcript is sent to Hugging Face for inference.

Translation is implemented as an explicit, opt-in local provider for the verified English-to-Vietnamese `OptimaMT/en-vi` pack. The first use requires consent and runs inference in the browser through Transformers.js/ONNX Runtime without sending transcript text to an inference service. Grammar/structure/expression remain limited to verified English surface patterns; unsupported language pairs remain unavailable.

### 6.6 Language Pack registry

The approved implementation adds an explicit local translation provider for `OptimaMT/en-vi`. First use requires consent, reports progress and initialization errors, and runs in-browser through Transformers.js/ONNX Runtime without sending transcript text to an inference service. Model assets use the browser cache; sentence translations and pack state use IndexedDB. Settings can remove the local Transformers.js cache and app translation cache. The current runtime does not expose a safe mid-download abort hook, so cancellation is not advertised.

`src/lib/ai/language-packs.ts` is the source of truth for verified downloadable packs. The first registry entry is `en-vi-optima-mt`, based on `OptimaMT/en-vi`. It records model ID, revision, CC-BY-4.0 license, runtime candidates, exact required file list and public file sizes, estimated memory, capability, and lifecycle status. The registry intentionally contains no model weights and does not initiate network access.

The minimum q8 inference file set currently recorded is `encoder_model_quantized.onnx` (47.1 MiB), `decoder_model_merged_quantized.onnx` (54.4 MiB), and tokenizer/config files totaling 8.030159 MiB, for a recorded total of 109.530159 MiB. This is the required inference subset, not the model repository total. Model-host metadata reports 155–198 MiB CPU memory for standard execution and 232–257 MiB for its optimized mode. The implemented installer requires explicit consent, shows these numbers and progress, caches model assets with Transformers.js and sentence results in IndexedDB, selects WebGPU when available, falls back to WASM, and exposes initialization/failure states before enabling translation.

### 6.7 Local speech pack and subtitle generation

The first speech pack is `Xenova/whisper-tiny`, Apache-2.0, multilingual, quantized q8. The recorded inference subset is approximately 44.9 MiB: quantized encoder/decoder plus tokenizer and processor files. The Learn workspace never downloads it automatically. For local video/audio, the user explicitly starts generation; the browser decodes media with Web Audio, downmixes and resamples it to 16 kHz mono, and sends only the resulting local `Float32Array` to the local Transformers.js pipeline. Timestamped Whisper chunks become subtitle cues, remain separate from imported cues until the user confirms replacement, persist in the lesson runtime, and can be exported to SRT/VTT. YouTube sources never enter this pipeline because the IFrame API is not a transcript or authorized media-download API.

The current implementation runs inference on the browser main thread. A Web Worker is a planned optimization for long media, not claimed as implemented. Runtime cancellation is not exposed because the current pipeline does not provide a safe abort contract; the UI prevents duplicate generation and reports failures for retry.

## 7. AI API contracts

These are proposed server contracts. The current repository only implements /api/ai-tutor.

### 7.1 Common response

~~~json
{
  "schemaVersion": "1.0",
  "status": "complete",
  "provider": {
    "mode": "local-deterministic",
    "providerId": "linguaflow-local",
    "providerVersion": "1",
    "modelVersion": null
  },
  "result": {},
  "warnings": [],
  "evidence": [],
  "uncertainty": [],
  "requestId": "opaque-request-id"
}
~~~

Statuses: complete, partial, unavailable, budget_disabled, consent_required, invalid_input, and failed.

Error codes: INVALID_REQUEST, AUTH_REQUIRED, CONSENT_REQUIRED, BUDGET_DISABLED, PROVIDER_UNAVAILABLE, RATE_LIMITED, INPUT_TOO_LARGE, PERMISSION_UNCERTAIN, SCHEMA_INVALID, and TIMEOUT.

### 7.2 POST /api/ai/video-context

Request fields: schemaVersion, videoId, transcriptId/version, bounded cue segments, source/target/explanation languages, proficiency, media asset references, and processing consent. Validate that transcript/cues belong to the video, enforce size limits, and require consent for remote processing.

Result fields: topic, summary, tone, segments with preserved boundaries, speakers only when reliable, actions, scenes, cultural references, relevant context, evidence references, and uncertainty.

### 7.3 POST /api/ai/sentence-analysis

Request fields: schemaVersion, videoId, cueId, sentence text/start/end/source language, previous/next context, video-context reference, target/native/explanation languages, proficiency, requested tools, and consent.

Result fields:

- translation: contextual translation and alternatives;
- vocabulary: term, meaning, usage, part of speech, examples, confidence;
- grammar: structure, tense/pattern, usage, explanation;
- sentenceStructure: subject, predicate, objects, complements, clauses, phrase relationships;
- expression: expression, tone, nuance, register, situations;
- practice: type, prompt, choices, answer, explanation, source cue.

All fields use evidence and may return unknown. This is a structured result, not a chat transcript.

### 7.4 POST /api/ai/visual-analysis (optional)

Request fields: videoId, permitted media asset references, frame timestamps, language settings, requested visual fields, and consent. Result contains observed facts, inferences, evidence-frame references, and uncertainty. The default local provider returns unavailable unless deterministic local metadata exists.

### 7.5 POST /api/ai/transcription (optional)

Request fields: authorized local/server media reference, duration, MIME type, language hint, segment limits, and consent. Result contains cues, timing, text, confidence, provider metadata, and warnings. It must not be presented as exact when confidence/timing is uncertain.

## 8. Hybrid video-analysis pipeline

~~~mermaid
sequenceDiagram
    participant User
    participant UI
    participant Local as Local repository
    participant Adapter as Media/subtitle adapters
    participant AI as AI orchestrator
    participant Provider as Local/mock/remote provider
    User->>UI: Select YouTube URL or local video
    UI->>Adapter: Validate source and permissions
    Adapter->>Local: Store metadata and temporary asset refs
    User->>UI: Select/import subtitle
    UI->>Adapter: Parse and validate SRT/VTT
    Adapter->>Local: Store transcript and cues
    UI->>AI: Request video context
    AI->>Local: Check cache and consent
    AI->>Provider: Analyze bounded context
    Provider-->>AI: Validated structured result
    AI->>Local: Store analysis/cache
    User->>UI: Select sentence
    UI->>AI: Request six-tool analysis
    AI->>Provider: Analyze sentence plus context
    Provider-->>AI: Validated result
    AI->>Local: Store sentence analysis/cache
~~~

Stages:

1. Ingest YouTube metadata or a browser-compatible local file and assign a stable video ID.
2. Validate source availability, embed capability, permissions, and processing consent.
3. Parse SRT/VTT and preserve cue boundaries.
4. Optionally transcribe only through an authorized path.
5. Optionally extract keyframes from permitted local media with frame/size limits.
6. Produce video context with topic, summary, segments, tone, scenes/actions, cultural references, evidence, and uncertainty.
7. Bind video, transcript version, media hashes, language roles, and analysis version into a context package.
8. Analyze a selected sentence using neighboring cues and relevant video context.
9. Persist validated results and usage accounting locally.

Sentence mode uses one cue and its context. Full-video mode tracks progress, segments, and session duration without analyzing every sentence. Both modes share the same domain records.

Subtitle requirements:

- SRT/VTT support multiline cues and Unicode.
- Validate nonnegative starts and end greater than start.
- Permit overlap with a warning.
- Preserve raw text and line breaks.
- Quarantine malformed timestamps with an import report.
- Do not invent sentence timestamps; logical sentences inherit the parent cue interval unless precise timing is independently available.

YouTube private, restricted, unavailable, and non-embeddable states are explicit failures. Missing subtitles are normal. Do not promise downloading, extraction, or bypassing platform restrictions. Respect platform terms, copyright, and user permission.

## 9. Cache architecture

### 9.1 Video-context key

~~~text
video-context:v{schema}:{contentHash}:{transcriptHash}:{transcriptVersion}:{analysisSchema}:{providerId}:{providerVersion}:{modelVersion}:{analysisLanguage}:{mediaAssetHashes}
~~~

Normalize and sort all components. Include relevant media hashes and language roles.

### 9.2 Sentence-analysis key

~~~text
sentence-analysis:v{schema}:{videoContextHash}:{cueId}:{sentenceTextHash}:{neighborContextHash}:{targetLanguage}:{explanationLanguage}:{nativeLanguage}:{proficiency}:{promptSchema}:{providerId}:{providerVersion}:{modelVersion}
~~~

### 9.3 Invalidation

Invalidate when source content, transcript text/boundaries/parser/version, analysis/prompt schema, provider/model version, language role, proficiency, relevant media hash, or consent changes. Invalidate invalid/incomplete results. At $0/month cache deterministic/mock results only. Never share personal learning context between users.

## 10. Security, privacy, and cost controls

### 10.1 Secrets and boundaries

- API keys are server-only and never use NEXT_PUBLIC names.
- The browser receives capability/status metadata, not secrets.
- Supabase browser access uses publishable/anon credentials protected by RLS.
- Service-role credentials, if ever required, remain server-only.

### 10.2 Consent

Before remote processing, show what leaves the device, why, provider mode, retention, and cost. Local-only mode makes no external request. Consent includes a timestamp and policy version and can be revoked.

Local-first does not mean no data leaves the device if a future provider processes user transcripts, audio, or images.

### 10.3 Abuse and cost controls

Enforce MIME checks, file-size/duration limits, transcript byte/cue/text limits, audio/frame/token limits, per-owner rate/concurrency limits, timeouts/cancellation, request validation, CSRF/origin controls, and usage ledger entries. A zero-budget policy returns BUDGET_DISABLED rather than silently calling a provider.

### 10.4 Privacy and retention

Keep guest records local. Never store video bytes or Blob URLs in localStorage. Prefer references and metadata over uploaded media. Minimize cloud transcript retention. Provide export/deletion. Make provenance and processing permission visible. Do not use personal learning data for provider training by default.

## 11. Testing and acceptance strategy

### 11.1 Current boundary

Current checks verify compilation and linting only. No automated tests were found for media, subtitle parsing, storage migration, auth, AI schemas, or RLS. These are not verified merely because source or documentation exists.

### 11.2 Required tests

| Layer | Required coverage |
|---|---|
| Unit | SRT/VTT timestamps, multiline/Unicode/overlap/malformed cues, language codes, cache keys, schema validators, migration transforms |
| Repository | IndexedDB CRUD/indexes, transaction rollback, quota, upgrades, export/import round trips |
| Component | Sentence selection, active cue sync, six-tool rendering, save/review, guest mode, settings persistence |
| Browser | Guest entry, local media, subtitle import, refresh persistence, vocabulary CRUD, export/import, review, real dashboard/history accuracy |
| Media | Supported browser formats, corrupt-file errors, Blob URL revoke, unavailable YouTube, missing subtitles |
| AI | Local provider zero-network guarantee, budget-disabled state, consent gate, timeout/rate limit, invalid JSON |
| Supabase | Two-user RLS isolation, ownership constraints, merge conflicts, tombstones, account deletion |
| Accessibility | Keyboard/focus, labels, live errors, contrast, reduced motion, mobile layout, RTL smoke test |

### 11.3 Completion rule

A feature is COMPLETE only when implementation exists, failure states are explicit, ownership/persistence are defined, focused tests pass, browser behavior is verified where relevant, and documentation does not overstate capability.

## 12. Dependency-aware implementation roadmap

### Phase 0 — Protect the current prototype

**Objective:** Preserve guest functionality and accurate claims.  
**Dependencies:** None.  
**Expected modules:** Existing local persistence, export/import, progress docs.  
**Acceptance:** Sample records cannot inflate metrics; export works; user changes are preserved.  
**Testing:** lint, TypeScript, build, guest smoke test.  
**Risks:** Legacy display dates and prototype IDs.

### Phase 1 — Domain types and repository boundary

**Objective:** Add typed domain models, repository interfaces, validation errors, stable IDs, and a shared language catalog.  
**Dependencies:** Phase 0.  
**Expected modules:** src/domain, src/repositories, validators.  
**Acceptance:** UI depends on interfaces rather than direct localStorage; five language roles are independent.  
**Testing:** model/validation unit tests.  
**Risks:** Breaking prototype shapes; retain adapters.

### Phase 2 — IndexedDB migration

**Objective:** Make IndexedDB primary and migrate localStorage safely.  
**Dependencies:** Phase 1 and export/import.  
**Expected modules:** storage wrapper, migrations, journal, repository tests.  
**Acceptance:** Fresh and migrated guests persist after refresh; failed migration preserves source data.  
**Testing:** upgrade/retry/rollback/quota/export/import/transaction tests.  
**Risks:** Browser compatibility and partial writes.

### Phase 3 — Video and transcript reliability

**Objective:** Add local video selection, YouTube handling, SRT/VTT, and cue synchronization.  
**Dependencies:** IndexedDB media/transcript stores.  
**Expected modules:** media adapters, subtitle parser, transcript/player components.  
**Acceptance:** Supported files play; unsupported/corrupt errors are actionable; cues sync; Blob URLs revoke; no invented timing.  
**Testing:** media fixtures, parser edge cases, browser playback, YouTube failures.  
**Risks:** Codec support, platform restrictions, copyright.

### Phase 4 — Structured learning tools

**Objective:** Use one selected-sentence context package for all six tools.  
**Dependencies:** Transcript context, schemas, local/mock provider.  
**Expected modules:** context service, six-tool components, sentence/review repositories.  
**Acceptance:** Tools share context; unavailable results are labeled; saved records retain provenance.  
**Testing:** schema, component, context propagation, practice scoring.  
**Risks:** Language-specific quality.

### Phase 5 — AI foundation

**Objective:** Implement AIProvider, local/mock provider, status envelope, cache, usage ledger, and consent gate.  
**Dependencies:** Phase 4.  
**Expected modules:** src/lib/ai, provider adapters, endpoints, validators.  
**Acceptance:** Default path makes zero external calls; remote providers require configuration and consent.  
**Testing:** network interception, budget, timeout, invalid JSON, rate/concurrency.  
**Risks:** Accidental paid fallback.

### Phase 6 — Genuine progress and review

**Objective:** Persist sessions, progress, review events, and dated activity from real actions.  
**Dependencies:** IndexedDB and player workflow.  
**Expected modules:** activity/review services and dashboard selectors.  
**Acceptance:** Metrics derive only from persisted events; streaks use real dates; samples are excluded.  
**Testing:** time zones, duplicate sessions, refresh, scheduling.

### Phase 7 — Optional Supabase sync

**Objective:** Add explicit opt-in sync without replacing guest mode.  
**Dependencies:** Stable local schema, export/import, live project validation, RLS tests.  
**Expected modules:** sync service, conflict resolver, consent UI, sync_metadata, auth boundary.  
**Acceptance:** Login does not upload; merge is previewed/confirmed; two users are isolated; deletion/export work.  
**Testing:** two-user RLS, offline retry, conflicts/tombstones, deletion rehearsal.  
**Risks:** Privacy, conflict complexity, cost.

### Phase 8 — Production readiness

**Objective:** Establish observability, accessibility, performance, legal/privacy review, and release gates.  
**Dependencies:** Prior phases.  
**Expected modules:** test harness, CI, privacy docs, minimized-data error reporting.  
**Acceptance:** Critical journeys pass on supported browsers/devices; marketing claims match evidence; cost controls are enforced.  
**Testing:** full matrix, accessibility, security, deployment rehearsal.

## 13. Unresolved questions

1. Which exact browser video formats are first-release supported?
2. May source and target languages differ in the first release?
3. Which subtitle translation sources are permitted, and may user-provided tracks sync to cloud?
4. What local media processing is acceptable on mobile?
5. What retention policy applies to any future remote provider?
6. May public catalog videos and analyses be shared, and what establishes that permission?
7. What local storage budget and cache cleanup policy should apply?
8. Which UI languages launch first, and who approves translation quality?
9. Is any remote AI budget allowed later, with what hard monthly ceiling and user quota?
10. What account/local-data deletion UX is required by the founder’s privacy policy?

## 14. Glossary

| Term | Definition |
|---|---|
| Cue | Timed subtitle unit with text and start/end boundaries. |
| Context package | Selected sentence, neighboring cues, video segment, language settings, and approved analysis. |
| Guest mode | Local-only use without account, Supabase, or cloud sync. |
| IndexedDB | Browser database for structured, larger, transactional local data. |
| Local-first | Usable with local persistence and no required cloud backend. |
| RLS | Supabase Row Level Security policies enforcing row ownership. |
| Tombstone | Retained deletion marker propagated during synchronization. |
| Provider adapter | Boundary translating the domain AI interface to a vendor/local implementation. |
| Deterministic provider | Local processor derived from known rules/data with no external AI call. |
| Provenance | Source record, cue, asset, or evidence supporting content. |
| Uncertainty | Explicit statement that a result is inferred, incomplete, or unsupported by evidence. |
| Schema version | Record/API version used for validation and migration. |
| Sync consent | Distinct permission to copy selected local data to cloud storage. |
