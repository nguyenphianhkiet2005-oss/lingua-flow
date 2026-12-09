# Supabase migration security and safety audit

**Scope:** Static review of `supabase/migrations/20261206000000_initial_schema.sql`, the TypeScript database model, and the architecture plan. No Supabase credentials were requested or used. No local or remote database was connected to, and the migration was not applied.

## Executive summary

The migration has nine tables with UUID primary keys, explicit foreign keys, validation constraints, supporting indexes, timestamp columns, RLS, and role grants. The user-owned learning tables require `user_id`, and their policies bind access to `auth.uid()`. Subscription rows are readable only by their owner and are not writable through client grants.

The review found one medium-severity RLS exposure and corrected it: the anonymous/published-video branch of the subtitle SELECT policy previously exposed private subtitle rows attached to a published video. The corrected policy requires `user_id IS NULL` for public subtitle access.

Profile creation was also missing. The corrected migration adds an auth-user insertion trigger using a `SECURITY DEFINER` function with a fixed empty `search_path`; direct function execution is revoked from client roles. The migration remains unapplied and is intentionally not idempotent.

## Finding summary

| # | Severity | File | Lines | Finding | Status |
|---|---|---|---|---|---|
| 1 | MEDIUM | `supabase/migrations/20261206000000_initial_schema.sql` | 315-328 | A published parent video previously made every subtitle row readable, including rows with a private `user_id`; `anon` has subtitle SELECT privilege. | Fixed: public branch now requires `user_id IS NULL`. |

No critical or high-severity issue was identified in this static review. This is not a substitute for testing the policies against an actual development Supabase project with separate user accounts.

## RLS review

RLS is enabled for all nine tables:

- `languages`: read-only catalog policy for `anon` and `authenticated`; no client write grant.
- `profiles`: select, insert, and update policies require `auth.uid() = id`; update includes both `USING` and `WITH CHECK`. No delete policy is granted to clients.
- `videos`: anonymous/authenticated reads are limited to published videos or the authenticated creator's own video. Client insert/update policies require the current user as `created_by` and constrain client-created/updated records to `draft`; deletion is limited to the creator's drafts.
- `subtitles`: public reads require both a published video and `user_id IS NULL`; a user can additionally read their own lines or lines on a video they own. Insert/update/delete require an authenticated owner and their own parent video. Update has both `USING` and `WITH CHECK`.
- `vocabulary`: authenticated CRUD is allowed only where the row's `user_id` is the current user; `WITH CHECK` validates inserts and updates.
- `learning_sessions`: authenticated CRUD is restricted by `user_id = auth.uid()`; `WITH CHECK` validates writes.
- `learning_progress`: authenticated CRUD is restricted by `user_id = auth.uid()`; `WITH CHECK` validates writes.
- `flashcard_reviews`: authenticated CRUD is restricted by `user_id = auth.uid()`; a composite FK ties each review to vocabulary owned by that same user.
- `subscriptions`: owner-only select policy. SQL grants do not permit client insert/update/delete; a trusted server/webhook flow is required.

No client-facing service-role key or service-role client is introduced. `.env.example` contains placeholders only; its publishable/anon key name is not a secret credential.

## Profile creation and function safety

`profiles.id` is a UUID primary key and FK to `auth.users(id) ON DELETE CASCADE`. The initial migration had no profile creation trigger, so normal sign-up would not automatically create a profile. The corrected migration adds an `AFTER INSERT` trigger on `auth.users`. Its `SECURITY DEFINER` function:

- sets `search_path` to an empty value and fully qualifies the public table;
- uses auth metadata only to choose the user's display name, with a safe fallback;
- assigns the seeded Vietnamese/English defaults;
- has direct execute rights revoked from `PUBLIC`, `anon`, and `authenticated`.

The existing profile RLS policies still prevent a client from inserting or updating a different user's profile. Trigger execution is server-side database behavior; it does not grant clients permission to impersonate another profile.

## Schema and relationship review

- **Profiles:** one per Supabase auth user; stores one current native, learning, and interface language plus subtitle/playback preferences.
- **Languages:** shared catalog, seeded for the eight prototype languages.
- **Videos:** supports multiple catalog/draft videos and source/target languages. Published content is publicly readable; users cannot publish a video through the client policies.
- **Subtitles:** supports ordered timed tracks per video, language, and kind (original/translation). The current unique key supports distinct languages/kinds but not multiple alternative tracks for the same language and kind.
- **Vocabulary:** private per-user rows, unique by normalized word and source language for each user. Optional video and subtitle links preserve provenance. The subtitle owner trigger now runs as a narrowly scoped definer so it can reliably inspect private subtitle ownership despite RLS.
- **Learning sessions:** private user history with optional video/language references and duration/learned-word snapshots.
- **Learning progress:** resumable per-user/per-video state, unique on `(user_id, video_id)`.
- **Flashcard reviews:** append-only review event history with owner-matched vocabulary relationship.
- **Subscriptions:** one current row per user, supporting free/trial/paid statuses and provider IDs; client roles cannot mutate billing state.

### Recommended follow-up schema improvements

1. Add a `user_languages` junction table if the product needs a persistent list of every language a user is studying, rather than only the current language preference plus languages present in learning records.
2. Add a `subtitle_tracks` table or a `track_code`/provider field if the same video may have multiple subtitle alternatives for the same language and original/translation kind.
3. Add a constraint/trigger ensuring `vocabulary.source_video_id` matches the video of `source_subtitle_id` when both are set, and that language references agree.
4. Consider changing `videos.created_by ON DELETE SET NULL`: deleting a creator currently leaves a draft video with no owner, which is not readable under the draft RLS policy. Choose cascade deletion or an explicit trusted reassignment/archive process.
5. Add stronger subscription plan/provider consistency constraints and make provider customer IDs unique where the billing provider guarantees uniqueness. Continue to accept subscription mutations only from a trusted server/webhook.
6. Require `published_at` for published videos, or make publication timestamp assignment part of a trusted publish operation.
7. Decide whether session word counts should be event-derived or stored snapshots; they are currently valid user-supplied values guarded only by non-negative checks.

These are design hardening opportunities, not currently identified cross-user access paths under the declared policies.

## Migration safety and execution order

- The migration targets a clean Supabase PostgreSQL project; `auth.users` and the `anon`/`authenticated` roles are Supabase-managed prerequisites.
- Tables and language seed rows are created before triggers and policies. All referenced tables/unique keys exist before dependent foreign keys are declared.
- Timestamp and ownership-check functions are created before their triggers. The profile trigger is created after `profiles` and `languages` exist.
- No destructive statements (`DROP`, `TRUNCATE`, or data deletion) are present.
- The language seed uses `ON CONFLICT` to refresh catalog display labels.
- The migration is **not safe to rerun**: `CREATE TABLE`, indexes, policies, and triggers will fail if already present. This is intentional for a versioned migration; apply it once through the migration runner and do not manually rerun against an already-migrated project.
- `psql` and the Supabase CLI are not installed in this environment. It has not been executed against PostgreSQL in this task, so parser/runtime behavior and RLS behavior remain to be verified in a disposable Supabase development project before production.

## Corrected SQL changes

1. Restrict publicly readable subtitles to shared rows (`user_id IS NULL`); private rows stay readable only through their owner/parent-owner branches.
2. Add an auth-user trigger to create one profile using seeded default languages.
3. Harden the vocabulary subtitle-owner trigger with `SECURITY DEFINER`, a fixed `search_path`, and revoked direct execute rights so RLS cannot hide a foreign private subtitle from its integrity check.
4. Revoke direct execute rights on trigger helper functions from client roles.
5. Update the architecture documentation to describe the corrected visibility and profile-creation behavior.

## Application checks

- ESLint: passed.
- TypeScript (`npx tsc --noEmit`): passed.
- Production build (`npm run build`): passed; all existing routes generated.
- Existing UI, localStorage utilities, and route behavior were not changed for this audit.
