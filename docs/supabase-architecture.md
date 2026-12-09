# LinguaFlow Supabase preparation

This document describes a database and application boundary for a future Supabase integration. The current application remains a browser-local prototype: no credentials are supplied, no authentication is added, and the UI continues to use its existing `localStorage` hook.

## Current application model

- `src/app/lib/demoData.ts` defines `VocabularyItem`, `LearningSession`, and `LinguaSettings`.
- `src/app/lib/usePersistentState.ts` provides hydration-safe browser persistence for the `linguaflow:vocabulary`, `linguaflow:settings`, and `linguaflow:history` keys.
- App Router pages and components currently read and update that hook directly.
- Prototype IDs are arbitrary strings and dates are display strings (for example, `"Today"`), not database UUIDs and timestamps. They must be mapped during a future import; do not cast these values to database rows.
- Profile email belongs to the authenticated Supabase user (`auth.users`), not to a public profile field.

## PostgreSQL entities and relationships

All application-owned database rows use UUID primary keys, `created_at` and `updated_at` timestamps, and a user ownership column or an explicit parent ownership relationship. `profiles.id` is the authenticated user's UUID. Supabase's `auth.users` table is managed by Supabase and is not recreated by this migration.

| Table | Purpose and key relationships | Important indexes |
| --- | --- | --- |
| `profiles` | One row per auth user. Stores display name and current language, subtitle, playback, theme, and reminder preferences. Language preferences reference `languages`. | PK `id`; language preference FKs |
| `languages` | Shared language catalog keyed by UUID, with a unique BCP-47-like code such as `en` or `vi`. Not user-owned. | Unique `code` |
| `videos` | Shared lessons or user-created videos. Source and target language FKs; optional `created_by` references the owner. Published catalog items can be read by everyone; drafts are private to their creator. | Status/source language; target language; creator/recent |
| `subtitles` | Ordered, timed subtitle lines for a video and language. Shared subtitle rows have a null `user_id`; private lines have their creator's user ID and belong to that user's video. | Unique video/language/kind/line; video/time; language |
| `vocabulary` | Private saved words. `user_id` is always required; language pair, optional video/subtitle source, translation, examples, and review flags are stored here. | User/recent; user/language; unique user/source-language/normalized-word |
| `learning_sessions` | Private viewing sessions with optional video and language pair, timestamps, duration, and words-learned count. | User/recent; user/video |
| `learning_progress` | Private per-user position and completion state for a video. A unique user/video pair gives one resumable progress record. | Unique user/video; user/recent |
| `flashcard_reviews` | Append-only review events associated with both a user and that user's vocabulary row. | User/reviewed time; vocabulary/reviewed time |
| `subscriptions` | Private subscription state associated with a user. Provider IDs are server-managed; clients can read only their own row. | Unique user; unique non-null provider subscription ID |

Language catalog entries are seeded in the migration. The auth-user trigger creates a matching profile with prototype-compatible default language preferences. Shared videos/subtitles are catalog content; RLS prevents a user from reading another user's drafts or private subtitle lines. Every explicitly private learning record carries `user_id`, and the composite vocabulary/review foreign key prevents attaching a review to another user's word.

## Security and RLS

- RLS is enabled on all nine public tables.
- `profiles`, `vocabulary`, `learning_sessions`, `learning_progress`, and `flashcard_reviews` are readable and writable only when their `user_id` (or profile `id`) equals `auth.uid()`.
- `videos` exposes published lessons for reading. A creator can read and manage their own draft; client policies only allow creating, updating, or deleting drafts. A trusted publishing workflow is required to expose catalog videos.
- `subtitles` are publicly readable only when the row has a null `user_id` and is attached to a published video, or when the row's `user_id`/parent video belongs to the current user. Only a video's creator can add/edit/delete their private subtitle rows.
- A `SECURITY DEFINER` trigger creates profiles after auth-user insertion. It uses an empty fixed `search_path`, fully qualified application objects, and has direct execute privileges revoked from client roles.
- `languages` is readable to `anon` and `authenticated`; it can only be changed through trusted migrations/admin operations.
- `subscriptions` is selectable by its owner but is not writable by client roles. A future trusted server/webhook integration must update billing state.
- The browser client uses only the Supabase publishable/anon key. That key is intentionally public and is not a secret; RLS is mandatory. Never put a service-role/secret key in `NEXT_PUBLIC_*` or browser code. Do not add a service-role key until a trusted server-only feature needs it.
- The migration grants table privileges as well as enabling RLS; both the SQL grants and policies are required.

## Application boundary

```text
src/
  app/                         Existing UI and localStorage prototype
    lib/demoData.ts            Existing prototype-only models and seed data
    lib/usePersistentState.ts  Existing prototype persistence; retain during migration
  hooks/                       Future React hooks that call services, not SQL/client directly
  lib/
    supabase/client.ts         Lazy browser client factory; no client is created at import
    database/database.types.ts Database rows, insert/update contracts, and Supabase Database type
    services/learningData.ts   UI-independent service contract for learning operations
  types/                       Shared application/domain types as they grow
supabase/
  migrations/                  Versioned PostgreSQL schema and RLS policies
docs/
  supabase-architecture.md     This architecture and implementation plan
```

The browser Supabase client factory is intentionally not called by current pages. Service input contracts omit `user_id`; a future implementation must obtain the authenticated user's ID from the Supabase auth session, never trust an ID supplied by the UI, and rely on RLS as the final guard. Components should eventually call React hooks; hooks call a service implementation; services make Supabase requests using the typed client. This keeps database details out of UI components. For authenticated App Router/server rendering, add the official `@supabase/ssr` cookie-aware browser/server clients in a later authentication step; do not pass a server secret to the browser.

## Safe localStorage transition

1. Keep the existing hook and its keys working as the fallback for unauthenticated/demo use.
2. Once auth exists, select a data service based on the authenticated session; do not silently replace browser data with an empty remote response.
3. Offer an explicit “Import browser data” operation. Read local values without deleting or rewriting them, show a preview/count, and require confirmation.
4. Import vocabulary with the database uniqueness rule `(user_id, source_language_id, lower(trim(word)))` and an upsert/duplicate report. Persist a migration marker only after the remote transaction succeeds. Keep the local copy until the user explicitly chooses to clear it.
5. Convert local display dates such as `"Today"` to actual timestamps during import, preserving the original string in an import report if it cannot be interpreted. Map arbitrary local IDs to newly created UUIDs and retain an old-ID-to-new-ID mapping while importing related records.
6. Import settings into the user's `profiles` row and history into `learning_sessions`; use `learning_progress` only when actual playback position is available.
7. Test retry/partial-failure behavior before making remote data the default. Never silently delete local data.

## Environment

Copy `.env.example` to `.env.local` only after creating a Supabase project. Set the project URL and public anon/publishable key from Supabase. The example contains placeholders, not working credentials. `.env*` is gitignored except for the safe example template.

## Step-by-step implementation plan

1. Create a Supabase project and configure authentication providers, redirect URLs, and allowed origins.
2. Apply `supabase/migrations/20261206000000_initial_schema.sql` to a disposable development project; review generated SQL and RLS behavior before production.
3. Add real local environment values (never commit `.env.local`) and smoke-test the lazy client factory.
4. Add cookie-aware Supabase browser/server clients with `@supabase/ssr`, session refresh, and protected route behavior.
5. Generate/refresh database TypeScript definitions from the project's actual schema, then align this prepared model with generated output.
6. Implement service functions and test RLS with two separate users, including cross-user read/write attempts and subscription write denial.
7. Add explicit preview/confirm/retry migration for localStorage data; retain local data until the user confirms cleanup.
8. Wire hooks and pages one user flow at a time, retaining a local demo mode and running lint, type-check, build, and browser journey tests after each step.

## Deliberate limitations

This preparation does not create Supabase credentials/project, connect the browser, implement sign-in, create an admin/service-role client, process payments, upload video files, or change existing routes/data behavior. The proposed schema should be validated against actual product decisions before production use.
