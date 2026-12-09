-- LinguaFlow initial schema for Supabase PostgreSQL.
-- Apply only to a development project first and review policies before production.

create table public.languages (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  native_name text not null,
  direction text not null default 'ltr' check (direction in ('ltr', 'rtl')),
  is_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.languages (code, name, native_name) values
  ('en', 'English', 'English'),
  ('vi', 'Vietnamese', 'Tiếng Việt'),
  ('ja', 'Japanese', '日本語'),
  ('ko', 'Korean', '한국어'),
  ('zh', 'Chinese', '中文'),
  ('es', 'Spanish', 'Español'),
  ('fr', 'French', 'Français'),
  ('de', 'German', 'Deutsch')
on conflict (code) do update
set name = excluded.name, native_name = excluded.native_name, updated_at = now();

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Learner',
  avatar_url text,
  native_language_id uuid references public.languages (id) on delete set null,
  learning_language_id uuid references public.languages (id) on delete set null,
  interface_language_id uuid references public.languages (id) on delete set null,
  subtitle_mode text not null default 'both' check (subtitle_mode in ('both', 'original_only', 'translation_only')),
  subtitle_position text not null default 'bottom' check (subtitle_position in ('top', 'middle', 'bottom')),
  original_subtitle_size smallint not null default 24 check (original_subtitle_size between 12 and 48),
  translation_subtitle_size smallint not null default 18 check (translation_subtitle_size between 12 and 48),
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  playback_speed numeric(3, 2) not null default 1.00 check (playback_speed between 0.25 and 3.00),
  notifications_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references auth.users (id) on delete set null,
  title text not null,
  description text,
  video_url text,
  thumbnail_url text,
  source_name text,
  source_language_id uuid not null references public.languages (id) on delete restrict,
  target_language_id uuid not null references public.languages (id) on delete restrict,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  difficulty text not null default 'beginner' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subtitles (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  language_id uuid not null references public.languages (id) on delete restrict,
  kind text not null default 'original' check (kind in ('original', 'translation')),
  line_number integer not null check (line_number >= 0),
  start_ms integer not null check (start_ms >= 0),
  end_ms integer not null check (end_ms > start_ms),
  text text not null check (length(btrim(text)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (video_id, language_id, kind, line_number)
);

create table public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  word text not null check (length(btrim(word)) > 0),
  translation text not null check (length(btrim(translation)) > 0),
  pronunciation text,
  part_of_speech text,
  meaning text,
  example text,
  example_translation text,
  source_name text,
  source_language_id uuid not null references public.languages (id) on delete restrict,
  target_language_id uuid references public.languages (id) on delete set null,
  source_video_id uuid references public.videos (id) on delete set null,
  source_subtitle_id uuid,
  difficulty text not null default 'beginner' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  is_learned boolean not null default false,
  is_difficult boolean not null default false,
  saved_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  constraint vocabulary_source_subtitle_fk
    foreign key (source_subtitle_id)
    references public.subtitles (id)
    on delete set null
);

create table public.learning_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  video_id uuid references public.videos (id) on delete set null,
  source_language_id uuid references public.languages (id) on delete set null,
  target_language_id uuid references public.languages (id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  words_learned integer not null default 0 check (words_learned >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at)
);

create table public.learning_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  video_id uuid not null references public.videos (id) on delete cascade,
  position_ms integer not null default 0 check (position_ms >= 0),
  completion_percent numeric(5, 2) not null default 0 check (completion_percent between 0 and 100),
  completed_at timestamptz,
  last_watched_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, video_id)
);

create table public.flashcard_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  vocabulary_id uuid not null,
  rating text not null check (rating in ('again', 'hard', 'good', 'easy')),
  reviewed_at timestamptz not null default now(),
  response_time_ms integer check (response_time_ms is null or response_time_ms >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint flashcard_reviews_vocabulary_owner_fk
    foreign key (user_id, vocabulary_id)
    references public.vocabulary (user_id, id)
    on delete cascade
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  provider text not null check (provider in ('stripe', 'manual')),
  provider_customer_id text,
  provider_subscription_id text,
  plan_code text not null default 'free',
  status text not null default 'free' check (status in ('free', 'trialing', 'active', 'past_due', 'canceled', 'incomplete')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (current_period_end is null or current_period_start is null or current_period_end >= current_period_start)
);

create index videos_status_languages_idx on public.videos (status, source_language_id, target_language_id);
create index videos_creator_recent_idx on public.videos (created_by, created_at desc);
create index subtitles_video_timeline_idx on public.subtitles (video_id, start_ms, line_number);
create index subtitles_language_idx on public.subtitles (language_id, video_id);
create index subtitles_user_idx on public.subtitles (user_id) where user_id is not null;
create index vocabulary_user_recent_idx on public.vocabulary (user_id, saved_at desc);
create index vocabulary_user_language_idx on public.vocabulary (user_id, source_language_id);
create unique index vocabulary_user_normalized_word_uidx
  on public.vocabulary (user_id, source_language_id, lower(btrim(word)));
create index learning_sessions_user_recent_idx on public.learning_sessions (user_id, started_at desc);
create index learning_sessions_user_video_idx on public.learning_sessions (user_id, video_id);
create index learning_progress_user_recent_idx on public.learning_progress (user_id, last_watched_at desc);
create index flashcard_reviews_user_recent_idx on public.flashcard_reviews (user_id, reviewed_at desc);
create index flashcard_reviews_vocabulary_recent_idx on public.flashcard_reviews (vocabulary_id, reviewed_at desc);
create unique index subscriptions_provider_subscription_uidx
  on public.subscriptions (provider, provider_subscription_id)
  where provider_subscription_id is not null;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.check_vocabulary_subtitle_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  subtitle_owner uuid;
begin
  if new.source_subtitle_id is null then
    return new;
  end if;

  select s.user_id into subtitle_owner
  from public.subtitles s
  where s.id = new.source_subtitle_id;

  if subtitle_owner is not null and subtitle_owner <> new.user_id then
    raise exception 'Vocabulary source subtitle must be public or owned by the same user';
  end if;

  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.check_vocabulary_subtitle_owner() from public, anon, authenticated;

create trigger vocabulary_check_subtitle_owner
before insert or update of source_subtitle_id, user_id on public.vocabulary
for each row execute function public.check_vocabulary_subtitle_owner();

create trigger languages_set_updated_at before update on public.languages
for each row execute function public.set_updated_at();
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger videos_set_updated_at before update on public.videos
for each row execute function public.set_updated_at();
create trigger subtitles_set_updated_at before update on public.subtitles
for each row execute function public.set_updated_at();
create trigger vocabulary_set_updated_at before update on public.vocabulary
for each row execute function public.set_updated_at();
create trigger learning_sessions_set_updated_at before update on public.learning_sessions
for each row execute function public.set_updated_at();
create trigger learning_progress_set_updated_at before update on public.learning_progress
for each row execute function public.set_updated_at();
create trigger flashcard_reviews_set_updated_at before update on public.flashcard_reviews
for each row execute function public.set_updated_at();
create trigger subscriptions_set_updated_at before update on public.subscriptions
for each row execute function public.set_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (
    id,
    display_name,
    native_language_id,
    learning_language_id,
    interface_language_id
  )
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      'Learner'
    ),
    (select id from public.languages where code = 'vi'),
    (select id from public.languages where code = 'en'),
    (select id from public.languages where code = 'en')
  );
  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

alter table public.languages enable row level security;
alter table public.profiles enable row level security;
alter table public.videos enable row level security;
alter table public.subtitles enable row level security;
alter table public.vocabulary enable row level security;
alter table public.learning_sessions enable row level security;
alter table public.learning_progress enable row level security;
alter table public.flashcard_reviews enable row level security;
alter table public.subscriptions enable row level security;

create policy "Languages are readable by everyone"
  on public.languages for select to anon, authenticated using (true);

create policy "Users can read their own profile"
  on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "Users can create their own profile"
  on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Published videos and own videos are readable"
  on public.videos for select to anon, authenticated
  using (status = 'published' or (select auth.uid()) = created_by);
create policy "Users can create their own videos"
  on public.videos for insert to authenticated
  with check ((select auth.uid()) = created_by and status = 'draft');
create policy "Users can update their own videos"
  on public.videos for update to authenticated
  using ((select auth.uid()) = created_by and status = 'draft')
  with check ((select auth.uid()) = created_by and status = 'draft');
create policy "Users can delete their own videos"
  on public.videos for delete to authenticated
  using ((select auth.uid()) = created_by and status = 'draft');

create policy "Published or owned video subtitles are readable"
  on public.subtitles for select to anon, authenticated
  using (
    user_id is null
    and exists (
      select 1 from public.videos v
      where v.id = video_id and v.status = 'published'
    )
    or (select auth.uid()) = user_id
    or exists (
      select 1 from public.videos v
      where v.id = video_id and v.created_by = (select auth.uid())
    )
  );
create policy "Video owners can add private subtitles"
  on public.subtitles for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.videos v
      where v.id = video_id and v.created_by = (select auth.uid())
    )
  );
create policy "Video owners can update private subtitles"
  on public.subtitles for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.videos v
      where v.id = video_id and v.created_by = (select auth.uid())
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.videos v
      where v.id = video_id and v.created_by = (select auth.uid())
    )
  );
create policy "Video owners can delete private subtitles"
  on public.subtitles for delete to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.videos v
      where v.id = video_id and v.created_by = (select auth.uid())
    )
  );

create policy "Users can manage their own vocabulary"
  on public.vocabulary for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can manage their own learning sessions"
  on public.learning_sessions for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can manage their own learning progress"
  on public.learning_progress for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can manage their own flashcard reviews"
  on public.flashcard_reviews for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can read their own subscription"
  on public.subscriptions for select to authenticated using ((select auth.uid()) = user_id);

grant usage on schema public to anon, authenticated;
grant select on public.languages to anon, authenticated;
grant select on public.videos, public.subtitles to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.videos, public.subtitles to authenticated;
grant select, insert, update, delete on public.vocabulary to authenticated;
grant select, insert, update, delete on public.learning_sessions to authenticated;
grant select, insert, update, delete on public.learning_progress to authenticated;
grant select, insert, update, delete on public.flashcard_reviews to authenticated;
grant select on public.subscriptions to authenticated;
