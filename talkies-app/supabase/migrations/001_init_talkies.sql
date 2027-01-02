-- Talkies (talkies.asmgkr.com) — Core Relational Schema (PostgreSQL / Supabase)
-- Locked 2027-01-02:
--   1. Published measurements are never overwritten; competing claims live in spec_claims.
--   2. Separate picture/sound verdicts and row_zone; zero PII in public tables.
--   3. Community reviews, favorite-scene discussions (spoiler-gated), and copyright-safe sharing.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null check (handle ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null,
  bio text,
  city text default 'Hyderabad',
  is_founder_eceo boolean default false,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.films (
  title_id text primary key,
  title text not null,
  release_year int,
  primary_language text,
  presented_aspect_ratio text,
  poster_url text,
  imdb_id text,
  letterboxd_slug text,
  created_at timestamptz not null default now()
);

create table if not exists public.venues (
  venue_id text primary key,
  name text not null,
  chain text,
  city text not null,
  area text,
  latitude double precision,
  longitude double precision,
  nearest_metro_station text,
  metro_walk_meters int,
  metro_checked_at date,
  status text not null default 'operational' check (status in ('operational', 'announced', 'renovating', 'closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.auditoriums (
  auditorium_id text primary key,
  venue_id text not null references public.venues(venue_id) on delete restrict,
  screen_name text not null,
  projection_tech text,
  audio_system text,
  is_premium_format boolean default false,
  best_row_zone text,
  last_verified_at date,
  created_at timestamptz not null default now()
);

-- Proofread & Challenge Spec Governance: never overwrite published values silently
create table if not exists public.spec_claims (
  id uuid primary key default gen_random_uuid(),
  auditorium_id text not null references public.auditoriums(auditorium_id) on delete cascade,
  metric_name text not null check (metric_name in ('screen_width_ft', 'screen_height_ft', 'projector', 'audio', 'screen_type')),
  metric_value text not null,
  source_name text not null,
  source_url text,
  claim_status text not null default 'reported' check (claim_status in ('verified', 'reported', 'disputed', 'challenged', 'superseded')),
  submitted_by uuid references public.profiles(id) on delete set null,
  notes text,
  checked_at date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.screenings (
  screening_id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title_id text not null references public.films(title_id) on delete restrict,
  auditorium_id text references public.auditoriums(auditorium_id) on delete set null,
  watch_date text not null,
  date_precision text not null default 'day' check (date_precision in ('day', 'month', 'year')),
  watch_year int not null,
  format_as_shown text,
  row_zone text not null default 'unknown' check (
    row_zone in ('front-rows', 'mid-rows', 'upper-rows', 'lower-balcony', 'upper-balcony', 'balcony', 'recliner', 'unknown')
  ),
  evidence_status text not null default 'claimed' check (evidence_status in ('confirmed', 'claimed')),
  source_type text not null default 'manual_log',
  picture_verdict text,
  sound_verdict text,
  credits_lights_off boolean,
  created_at timestamptz not null default now()
);

create table if not exists public.experience_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title_id text not null references public.films(title_id) on delete cascade,
  auditorium_id text references public.auditoriums(auditorium_id) on delete set null,
  screening_id text references public.screenings(screening_id) on delete set null,
  headline text not null,
  body text not null,
  picture_notes text,
  sound_notes text,
  recommended_row_zone text,
  has_spoilers boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.scene_discussions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title_id text not null references public.films(title_id) on delete cascade,
  auditorium_id text references public.auditoriums(auditorium_id) on delete set null,
  scene_title text not null,
  timestamp_hint text,
  body text not null,
  has_spoilers boolean not null default true,
  upvotes int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.community_media (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title_id text references public.films(title_id) on delete set null,
  auditorium_id text references public.auditoriums(auditorium_id) on delete set null,
  media_kind text not null check (media_kind in ('lobby_photo', 'marquee_photo', 'redrawn_stub', 'scale_graphic', 'fan_art')),
  storage_path text not null,
  caption text,
  copyright_attested boolean not null check (copyright_attested = true),
  exif_stripped boolean not null default true check (exif_stripped = true),
  moderation_status text not null default 'approved' check (moderation_status in ('pending', 'approved', 'removed')),
  created_at timestamptz not null default now()
);

create or replace view public.v_user_film_seals as
select
  s.user_id,
  p.handle,
  p.is_founder_eceo,
  s.title_id,
  f.title,
  count(*) as total_watches,
  (count(*) >= 2) as is_repeat_approved,
  case when p.is_founder_eceo and count(*) >= 2 then '#ECEOApproved' when count(*) >= 2 then 'Went Back' else null end as badge_label
from public.screenings s
join public.profiles p on p.id = s.user_id
join public.films f on f.title_id = s.title_id
group by s.user_id, p.handle, p.is_founder_eceo, s.title_id, f.title;

create or replace view public.v_user_hall_seals as
select
  s.user_id,
  p.handle,
  p.is_founder_eceo,
  s.auditorium_id,
  a.screen_name,
  v.name as venue_name,
  count(*) as total_visits,
  (count(*) >= 2) as is_repeat_approved,
  case when p.is_founder_eceo and count(*) >= 2 then '#ECEOApprovedHall' when count(*) >= 2 then 'Regular' else null end as badge_label
from public.screenings s
join public.profiles p on p.id = s.user_id
join public.auditoriums a on a.auditorium_id = s.auditorium_id
join public.venues v on v.venue_id = a.venue_id
where s.auditorium_id is not null and s.auditorium_id <> 'unknown'
group by s.user_id, p.handle, p.is_founder_eceo, s.auditorium_id, a.screen_name, v.name;

alter table public.profiles enable row level security;
alter table public.films enable row level security;
alter table public.venues enable row level security;
alter table public.auditoriums enable row level security;
alter table public.spec_claims enable row level security;
alter table public.screenings enable row level security;
alter table public.experience_reviews enable row level security;
alter table public.scene_discussions enable row level security;
alter table public.community_media enable row level security;

create policy "Public read profiles" on public.profiles for select using (true);
create policy "Public read films" on public.films for select using (true);
create policy "Public read venues" on public.venues for select using (true);
create policy "Public read auditoriums" on public.auditoriums for select using (true);
create policy "Public read spec_claims" on public.spec_claims for select using (true);
create policy "Public read screenings" on public.screenings for select using (true);
create policy "Public read reviews" on public.experience_reviews for select using (true);
create policy "Public read discussions" on public.scene_discussions for select using (true);
create policy "Public read approved media" on public.community_media for select using (moderation_status = 'approved');

create policy "Owner write screenings" on public.screenings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner write reviews" on public.experience_reviews for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner write discussions" on public.scene_discussions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner write media" on public.community_media for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Authenticated submit spec challenge" on public.spec_claims for insert with check (auth.uid() = submitted_by and claim_status = 'challenged');
