-- Closes the gaps found while reviewing 001_init_talkies.sql.
--
-- Row level security decides which rows a member can touch. It does not decide
-- which columns, and Supabase grants every column to anon and authenticated by
-- default. So each protected value is guarded twice here: the column is not
-- granted, and a policy or trigger refuses it if a later grant brings it back.
--
-- Only service_role (moderation, imports) can set the founder flag, confirm a
-- visit, change a spec claim's status, approve media or hide a post.

-- ---------------------------------------------------------------------------
-- 1. Start from no write access
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon, authenticated;
grant all on all tables in schema public to service_role;

-- Views run with the owner's rights unless told otherwise, which skips RLS.
alter view public.v_user_film_seals set (security_invoker = true);
alter view public.v_user_hall_seals set (security_invoker = true);

drop policy "Owner write screenings" on public.screenings;
drop policy "Owner write reviews" on public.experience_reviews;
drop policy "Owner write discussions" on public.scene_discussions;
drop policy "Owner write media" on public.community_media;
drop policy "Authenticated submit spec challenge" on public.spec_claims;
drop policy "Public read reviews" on public.experience_reviews;
drop policy "Public read discussions" on public.scene_discussions;
drop policy "Public read spec_claims" on public.spec_claims;
drop policy "Public read approved media" on public.community_media;

-- ---------------------------------------------------------------------------
-- 2. Profiles: 001 had no insert policy, so nobody could join
-- ---------------------------------------------------------------------------
update public.profiles set is_founder_eceo = false where is_founder_eceo is null;
alter table public.profiles
  alter column is_founder_eceo set not null,
  alter column city drop default,
  add constraint profiles_display_name_length check (char_length(btrim(display_name)) between 1 and 60),
  add constraint profiles_bio_length check (char_length(bio) <= 300),
  add constraint profiles_city_length check (char_length(city) <= 60);

grant insert (id, handle, display_name, bio, city) on public.profiles to authenticated;
grant update (display_name, bio, city) on public.profiles to authenticated;

create policy "Member creates own profile" on public.profiles
  for insert to authenticated
  with check (
    id = (select auth.uid())
    and not is_founder_eceo
    and handle !~ '(asmgkr|abhishek|simgekar|eceo|founder|admin|moderator|official|talkies|supabase)'
  );

create policy "Member edits own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create function public.guard_founder_flag() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated')
     and new.is_founder_eceo is distinct from (case when tg_op = 'UPDATE' then old.is_founder_eceo else false end)
  then
    raise exception 'The founder flag cannot be set by members' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_founder_flag before insert or update on public.profiles
  for each row execute function public.guard_founder_flag();

-- ---------------------------------------------------------------------------
-- 3. Spec claims: members may only add a challenge, with a link
-- ---------------------------------------------------------------------------
alter table public.spec_claims
  alter column claim_status set default 'challenged',
  add column moderation_status text not null default 'visible' check (moderation_status in ('visible', 'removed')),
  add constraint spec_claims_value_shape check (
    metric_name not in ('screen_width_ft', 'screen_height_ft') or metric_value ~ '^[0-9]{1,3}(\.[0-9]{1,2})?$'
  ),
  add constraint spec_claims_lengths check (
    char_length(btrim(metric_value)) between 1 and 80
    and char_length(btrim(source_name)) between 2 and 120
    and char_length(source_url) <= 500
    and char_length(notes) <= 600
  ),
  add constraint spec_claims_url_scheme check (source_url ~ '^https?://[^[:space:]]+$');

create unique index spec_claims_one_open_challenge
  on public.spec_claims (submitted_by, auditorium_id, metric_name)
  where claim_status = 'challenged';

grant insert (auditorium_id, metric_name, metric_value, source_name, source_url, notes, submitted_by)
  on public.spec_claims to authenticated;
grant delete on public.spec_claims to authenticated;

create policy "Read visible spec claims" on public.spec_claims
  for select using (moderation_status = 'visible' or submitted_by = (select auth.uid()));

create policy "Member submits a challenge" on public.spec_claims
  for insert to authenticated
  with check (
    submitted_by = (select auth.uid())
    and claim_status = 'challenged'
    and moderation_status = 'visible'
    and source_url is not null
  );

create policy "Member withdraws own open challenge" on public.spec_claims
  for delete to authenticated
  using (submitted_by = (select auth.uid()) and claim_status = 'challenged');

-- ---------------------------------------------------------------------------
-- 4. Screenings: a member's own log is always "claimed"
-- ---------------------------------------------------------------------------
alter table public.screenings
  -- The id is not granted, so nobody can reserve an id the founder import will need.
  alter column screening_id set default ('member-' || gen_random_uuid()::text),
  add constraint screenings_date_matches_precision check (
    (date_precision = 'day' and watch_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
    or (date_precision = 'month' and watch_date ~ '^[0-9]{4}-[0-9]{2}$')
    or (date_precision = 'year' and watch_date ~ '^[0-9]{4}$')
  ),
  add constraint screenings_year_matches_date check (left(watch_date, 4) = watch_year::text),
  add constraint screenings_source_type check (source_type in (
    'email_receipt', 'physical_ticket', 'kiosk_receipt', 'sms_confirmation',
    'm_ticket_screenshot', 'shared_link', 'manual_log'
  )),
  add constraint screenings_lengths check (
    char_length(format_as_shown) <= 80
    and char_length(picture_verdict) <= 400
    and char_length(sound_verdict) <= 400
  );

grant insert (user_id, title_id, auditorium_id, watch_date, date_precision, watch_year, format_as_shown,
              row_zone, picture_verdict, sound_verdict, credits_lights_off)
  on public.screenings to authenticated;
grant update (auditorium_id, format_as_shown, row_zone, picture_verdict, sound_verdict, credits_lights_off)
  on public.screenings to authenticated;
grant delete on public.screenings to authenticated;

-- A future date would publish where someone is going to be.
create policy "Member logs a past visit" on public.screenings
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and evidence_status = 'claimed'
    and source_type = 'manual_log'
    and watch_date collate "C" <= to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM-DD') collate "C"
  );

create policy "Member edits own visit" on public.screenings
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Member deletes own visit" on public.screenings
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 5. Reviews
-- ---------------------------------------------------------------------------
alter table public.experience_reviews
  add column moderation_status text not null default 'visible' check (moderation_status in ('visible', 'removed')),
  add constraint experience_reviews_lengths check (
    char_length(btrim(headline)) between 3 and 120
    and char_length(btrim(body)) between 10 and 4000
    and char_length(picture_notes) <= 400
    and char_length(sound_notes) <= 400
  ),
  add constraint experience_reviews_row_zone check (recommended_row_zone in (
    'front-rows', 'mid-rows', 'upper-rows', 'lower-balcony', 'upper-balcony', 'balcony', 'recliner'
  ));

create index experience_reviews_title on public.experience_reviews (title_id, created_at desc);
create index experience_reviews_hall on public.experience_reviews (auditorium_id, created_at desc);

grant insert (user_id, title_id, auditorium_id, screening_id, headline, body, picture_notes, sound_notes,
              recommended_row_zone, has_spoilers)
  on public.experience_reviews to authenticated;
grant update (auditorium_id, headline, body, picture_notes, sound_notes, recommended_row_zone, has_spoilers)
  on public.experience_reviews to authenticated;
grant delete on public.experience_reviews to authenticated;

create policy "Read visible reviews" on public.experience_reviews
  for select using (moderation_status = 'visible' or user_id = (select auth.uid()));

-- A review can only point at the author's own visit to the same film.
create policy "Member posts own review" on public.experience_reviews
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and moderation_status = 'visible'
    and (
      screening_id is null
      or exists (
        select 1 from public.screenings s
        where s.screening_id = experience_reviews.screening_id
          and s.user_id = (select auth.uid())
          and s.title_id = experience_reviews.title_id
      )
    )
  );

create policy "Member edits own review" on public.experience_reviews
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Member deletes own review" on public.experience_reviews
  for delete to authenticated
  using (user_id = (select auth.uid()));

create function public.touch_updated_at() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger touch_updated_at before update on public.experience_reviews
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 6. Scene threads and replies
-- ---------------------------------------------------------------------------
-- 001 let authors write their own upvote count. A real count needs one row per
-- voter, so the column goes until that table exists.
alter table public.scene_discussions
  drop column upvotes,
  add column moderation_status text not null default 'visible' check (moderation_status in ('visible', 'removed')),
  add constraint scene_discussions_lengths check (
    char_length(btrim(scene_title)) between 3 and 120
    and char_length(btrim(body)) between 10 and 4000
    and char_length(timestamp_hint) <= 40
  );

create index scene_discussions_title on public.scene_discussions (title_id, created_at desc);

grant insert (user_id, title_id, auditorium_id, scene_title, timestamp_hint, body, has_spoilers)
  on public.scene_discussions to authenticated;
grant update (auditorium_id, scene_title, timestamp_hint, body, has_spoilers)
  on public.scene_discussions to authenticated;
grant delete on public.scene_discussions to authenticated;

create policy "Read visible discussions" on public.scene_discussions
  for select using (moderation_status = 'visible' or user_id = (select auth.uid()));

create policy "Member starts a thread" on public.scene_discussions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and moderation_status = 'visible');

create policy "Member edits own thread" on public.scene_discussions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Member deletes own thread" on public.scene_discussions
  for delete to authenticated
  using (user_id = (select auth.uid()));

create table public.scene_replies (
  id uuid primary key default gen_random_uuid(),
  discussion_id uuid not null references public.scene_discussions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 2 and 2000),
  moderation_status text not null default 'visible' check (moderation_status in ('visible', 'removed')),
  created_at timestamptz not null default now()
);

create index scene_replies_discussion on public.scene_replies (discussion_id, created_at);

alter table public.scene_replies enable row level security;
revoke all on public.scene_replies from anon, authenticated;
grant select on public.scene_replies to anon, authenticated;
grant insert (discussion_id, user_id, body) on public.scene_replies to authenticated;
grant delete on public.scene_replies to authenticated;
grant all on public.scene_replies to service_role;

-- The subquery runs under the reader's own policies, so replies disappear with their thread.
create policy "Read replies on readable threads" on public.scene_replies
  for select using (
    (moderation_status = 'visible' or user_id = (select auth.uid()))
    and exists (select 1 from public.scene_discussions d where d.id = scene_replies.discussion_id)
  );

create policy "Member replies to a visible thread" on public.scene_replies
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and moderation_status = 'visible'
    and exists (
      select 1 from public.scene_discussions d
      where d.id = scene_replies.discussion_id and d.moderation_status = 'visible'
    )
  );

create policy "Member deletes own reply" on public.scene_replies
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 7. Media: 001 published uploads as approved and EXIF-stripped by default
-- ---------------------------------------------------------------------------
alter table public.community_media
  alter column moderation_status set default 'pending',
  alter column exif_stripped set default false,
  drop constraint community_media_exif_stripped_check,
  add constraint community_media_approved_is_clean check (moderation_status <> 'approved' or exif_stripped),
  add constraint community_media_lengths check (char_length(caption) <= 300 and char_length(storage_path) <= 300);

grant insert (user_id, title_id, auditorium_id, media_kind, storage_path, caption, copyright_attested)
  on public.community_media to authenticated;
grant delete on public.community_media to authenticated;

create policy "Read approved or own media" on public.community_media
  for select using (moderation_status = 'approved' or user_id = (select auth.uid()));

create policy "Member submits media for review" on public.community_media
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and moderation_status = 'pending'
    and not exif_stripped
    and starts_with(storage_path, (select auth.uid())::text || '/')
    and storage_path !~ '\.\.'
  );

create policy "Member deletes own media" on public.community_media
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 8. Posting limit: posts appear before anyone reviews them
-- ---------------------------------------------------------------------------
create function public.enforce_hourly_limit() returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare
  recent int;
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  execute format(
    'select count(*) from %I.%I where %I = $1 and created_at > now() - interval ''1 hour''',
    tg_table_schema, tg_table_name, tg_argv[0]
  ) into recent using (select auth.uid());
  if recent >= tg_argv[1]::int then
    raise exception 'Posting limit reached. Try again in an hour.' using errcode = 'P0001', hint = 'hourly_limit';
  end if;
  return new;
end;
$$;

create trigger enforce_hourly_limit before insert on public.experience_reviews
  for each row execute function public.enforce_hourly_limit('user_id', '10');
create trigger enforce_hourly_limit before insert on public.scene_discussions
  for each row execute function public.enforce_hourly_limit('user_id', '10');
create trigger enforce_hourly_limit before insert on public.scene_replies
  for each row execute function public.enforce_hourly_limit('user_id', '30');
create trigger enforce_hourly_limit before insert on public.spec_claims
  for each row execute function public.enforce_hourly_limit('submitted_by', '10');
create trigger enforce_hourly_limit before insert on public.community_media
  for each row execute function public.enforce_hourly_limit('user_id', '10');

revoke execute on function public.guard_founder_flag() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.enforce_hourly_limit() from public, anon, authenticated;
