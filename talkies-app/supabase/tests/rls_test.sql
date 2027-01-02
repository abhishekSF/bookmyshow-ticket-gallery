-- Row level security tests for 001_init_talkies.sql + 002_harden_rls.sql.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
--
-- Runs inside one transaction and rolls back. Every check raises on failure, so
-- ON_ERROR_STOP turns the first broken rule into a non-zero exit. Needs a
-- Supabase-style database (anon, authenticated and service_role, auth.users,
-- auth.uid()) with both migrations applied. The seed is optional.

\set ON_ERROR_STOP on
begin;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid::text, true);
  execute 'set local role authenticated';
end $$;

create function pg_temp.logout() returns void language plpgsql as $$
begin
  execute 'set local role anon';
  perform set_config('request.jwt.claim.sub', '', true);
end $$;

create function pg_temp.as_owner() returns void language plpgsql as $$
begin
  execute 'reset role';
end $$;

-- Runs sql and fails unless it raises one of the expected SQLSTATEs.
create function pg_temp.must_fail(sql text, codes text[], why text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    if sqlstate = any (codes) then return; end if;
    raise exception 'FAIL: % (unexpected % : %)', why, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL: % (the statement succeeded)', why;
end $$;

create function pg_temp.must_affect(sql text, expected int, why text) returns void language plpgsql as $$
declare n int;
begin
  execute sql;
  get diagnostics n = row_count;
  if n <> expected then raise exception 'FAIL: % (changed % rows, expected %)', why, n, expected; end if;
end $$;

create function pg_temp.must_count(sql text, expected bigint, why text) returns void language plpgsql as $$
declare n bigint;
begin
  execute sql into n;
  if n is distinct from expected then raise exception 'FAIL: % (got %, expected %)', why, n, expected; end if;
end $$;

-- ---------------------------------------------------------------------------
-- Fixtures, written as the owner
-- ---------------------------------------------------------------------------
insert into auth.users (id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333333');
insert into public.films (title_id, title) values ('rls-film', 'RLS Film') on conflict do nothing;
insert into public.venues (venue_id, name, city) values ('rls-venue', 'RLS Venue', 'Hyderabad') on conflict do nothing;
insert into public.auditoriums (auditorium_id, venue_id, screen_name) values ('rls-hall', 'rls-venue', 'Screen 1') on conflict do nothing;
insert into public.profiles (id, handle, display_name, is_founder_eceo)
  values ('33333333-3333-4333-8333-333333333333', 'founder_fixture', 'Founder fixture', true);

-- ---------------------------------------------------------------------------
-- Anonymous visitors read public rows and write nothing
-- ---------------------------------------------------------------------------
select pg_temp.logout();
select pg_temp.must_count($q$ select count(*) from public.films where title_id = 'rls-film' $q$, 1, 'anon reads films');
select pg_temp.must_fail($q$ insert into public.profiles (id, handle, display_name) values ('11111111-1111-4111-8111-111111111111', 'alice', 'Alice') $q$,
  '{42501}', 'anon cannot create a profile');
select pg_temp.must_fail($q$ insert into public.experience_reviews (user_id, title_id, headline, body) values ('11111111-1111-4111-8111-111111111111', 'rls-film', 'Hello there', 'A review body long enough.') $q$,
  '{42501}', 'anon cannot post a review');
select pg_temp.must_fail($q$ insert into public.spec_claims (auditorium_id, metric_name, metric_value, source_name, source_url) values ('rls-hall', 'screen_width_ft', '50', 'Someone', 'https://example.test') $q$,
  '{42501}', 'anon cannot challenge a spec');
select pg_temp.must_fail($q$ update public.auditoriums set screen_name = 'Hacked' $q$, '{42501}', 'anon cannot edit halls');
select pg_temp.must_fail($q$ insert into public.films (title_id, title) values ('x', 'X') $q$, '{42501}', 'anon cannot add films');

-- ---------------------------------------------------------------------------
-- Profiles: join, but never as the founder
-- ---------------------------------------------------------------------------
select pg_temp.login('11111111-1111-4111-8111-111111111111');
select pg_temp.must_fail($q$ insert into public.profiles (id, handle, display_name, is_founder_eceo) values ('11111111-1111-4111-8111-111111111111', 'alice', 'Alice', true) $q$,
  '{42501}', 'a member cannot join with the founder flag');
select pg_temp.must_fail($q$ insert into public.profiles (id, handle, display_name) values ('22222222-2222-4222-8222-222222222222', 'mallory', 'Mallory') $q$,
  '{42501}', 'a member cannot create a profile for someone else');
select pg_temp.must_fail($q$ insert into public.profiles (id, handle, display_name) values ('11111111-1111-4111-8111-111111111111', 'asmgkr_fan', 'Alice') $q$,
  '{42501, 23514}', 'a handle cannot borrow the founder name');
select pg_temp.must_affect($q$ insert into public.profiles (id, handle, display_name) values ('11111111-1111-4111-8111-111111111111', 'alice', 'Alice') $q$,
  1, 'a member creates their own profile');
select pg_temp.must_fail($q$ update public.profiles set is_founder_eceo = true where id = '11111111-1111-4111-8111-111111111111' $q$,
  '{42501}', 'a member cannot grant themselves the founder flag');
select pg_temp.must_fail($q$ update public.profiles set handle = 'alice2' where id = '11111111-1111-4111-8111-111111111111' $q$,
  '{42501}', 'a member cannot rename their handle');
select pg_temp.must_affect($q$ update public.profiles set bio = 'Edited by Alice' where id = '33333333-3333-4333-8333-333333333333' $q$,
  0, 'a member cannot touch another profile');
select pg_temp.must_affect($q$ update public.profiles set bio = 'Front rows, always.' where id = '11111111-1111-4111-8111-111111111111' $q$,
  1, 'a member edits their own bio');

-- Even if a later migration grants the column back, the trigger still refuses.
select pg_temp.as_owner();
grant update (is_founder_eceo) on public.profiles to authenticated;
select pg_temp.login('11111111-1111-4111-8111-111111111111');
select pg_temp.must_fail($q$ update public.profiles set is_founder_eceo = true where id = '11111111-1111-4111-8111-111111111111' $q$,
  '{42501}', 'the founder trigger holds when the column grant returns');
select pg_temp.as_owner();
revoke update (is_founder_eceo) on public.profiles from authenticated;

select pg_temp.login('22222222-2222-4222-8222-222222222222');
select pg_temp.must_affect($q$ insert into public.profiles (id, handle, display_name) values ('22222222-2222-4222-8222-222222222222', 'bob', 'Bob') $q$,
  1, 'a second member joins');

-- ---------------------------------------------------------------------------
-- Spec claims: members add challenges only, and cannot verify anything
-- ---------------------------------------------------------------------------
select pg_temp.login('11111111-1111-4111-8111-111111111111');
select pg_temp.must_fail($q$ insert into public.spec_claims (auditorium_id, metric_name, metric_value, source_name, source_url, submitted_by, claim_status) values ('rls-hall', 'screen_width_ft', '50', 'Tape', 'https://example.test/a', '11111111-1111-4111-8111-111111111111', 'verified') $q$,
  '{42501}', 'a member cannot file a verified claim');
select pg_temp.must_fail($q$ insert into public.spec_claims (auditorium_id, metric_name, metric_value, source_name, source_url, submitted_by) values ('rls-hall', 'screen_width_ft', '50', 'Tape', 'https://example.test/a', '22222222-2222-4222-8222-222222222222') $q$,
  '{42501}', 'a member cannot file a claim as someone else');
select pg_temp.must_fail($q$ insert into public.spec_claims (auditorium_id, metric_name, metric_value, source_name, submitted_by) values ('rls-hall', 'screen_width_ft', '50', 'Tape', '11111111-1111-4111-8111-111111111111') $q$,
  '{42501, 23514}', 'a challenge needs a source link');
select pg_temp.must_fail($q$ insert into public.spec_claims (auditorium_id, metric_name, metric_value, source_name, source_url, submitted_by) values ('rls-hall', 'screen_width_ft', 'about fifty', 'Tape', 'https://example.test/a', '11111111-1111-4111-8111-111111111111') $q$,
  '{23514}', 'a width challenge is a number');
select pg_temp.must_fail($q$ insert into public.spec_claims (auditorium_id, metric_name, metric_value, source_name, source_url, submitted_by) values ('rls-hall', 'screen_width_ft', '50', 'Tape', 'javascript:alert(1)', '11111111-1111-4111-8111-111111111111') $q$,
  '{23514}', 'a source link is http or https');
select pg_temp.must_fail($q$ insert into public.spec_claims (auditorium_id, metric_name, metric_value, source_name, source_url, submitted_by, checked_at) values ('rls-hall', 'screen_width_ft', '50', 'Tape', 'https://example.test/a', '11111111-1111-4111-8111-111111111111', '2030-01-01') $q$,
  '{42501}', 'a member cannot set the checked date');
select pg_temp.must_affect($q$ insert into public.spec_claims (auditorium_id, metric_name, metric_value, source_name, source_url, submitted_by, notes) values ('rls-hall', 'screen_width_ft', '50', 'Tape measure', 'https://example.test/a', '11111111-1111-4111-8111-111111111111', 'Measured from the front row.') $q$,
  1, 'a member files a challenge');
select pg_temp.must_fail($q$ insert into public.spec_claims (auditorium_id, metric_name, metric_value, source_name, source_url, submitted_by) values ('rls-hall', 'screen_width_ft', '51', 'Tape', 'https://example.test/b', '11111111-1111-4111-8111-111111111111') $q$,
  '{23505}', 'one open challenge per member, hall and metric');
select pg_temp.must_fail($q$ update public.spec_claims set claim_status = 'verified' $q$, '{42501}', 'a member cannot verify a claim');
select pg_temp.must_affect($q$ delete from public.spec_claims where submitted_by is null $q$, 0, 'a member cannot delete published claims');
select pg_temp.must_affect($q$ delete from public.spec_claims where submitted_by = '22222222-2222-4222-8222-222222222222' $q$,
  0, 'a member cannot withdraw someone else''s challenge');

-- ---------------------------------------------------------------------------
-- Screenings: a member's log is claimed, past, and their own
-- ---------------------------------------------------------------------------
select pg_temp.login('11111111-1111-4111-8111-111111111111');
select pg_temp.must_fail($q$ insert into public.screenings (user_id, title_id, auditorium_id, watch_date, date_precision, watch_year, row_zone, evidence_status) values ('11111111-1111-4111-8111-111111111111', 'rls-film', 'rls-hall', '2026-12-01', 'day', 2026, 'mid-rows', 'confirmed') $q$,
  '{42501}', 'a member cannot mark their own visit confirmed');
select pg_temp.must_fail($q$ insert into public.screenings (screening_id, user_id, title_id, watch_date, date_precision, watch_year) values ('2026-12-31-jumanji-open-world', '11111111-1111-4111-8111-111111111111', 'rls-film', '2026-12-01', 'day', 2026) $q$,
  '{42501}', 'a member cannot choose a screening id');
select pg_temp.must_fail($q$ insert into public.screenings (user_id, title_id, watch_date, date_precision, watch_year) values ('11111111-1111-4111-8111-111111111111', 'rls-film', '2099-01-01', 'day', 2099) $q$,
  '{42501}', 'a member cannot log a future visit');
select pg_temp.must_fail($q$ insert into public.screenings (user_id, title_id, watch_date, date_precision, watch_year) values ('11111111-1111-4111-8111-111111111111', 'rls-film', '2026-12', 'day', 2026) $q$,
  '{23514}', 'the date matches its precision');
select pg_temp.must_affect($q$ insert into public.screenings (user_id, title_id, auditorium_id, watch_date, date_precision, watch_year, row_zone) values ('11111111-1111-4111-8111-111111111111', 'rls-film', 'rls-hall', '2026-12-01', 'day', 2026, 'mid-rows') $q$,
  1, 'a member logs a past visit');
select pg_temp.must_count($q$ select count(*) from public.screenings where user_id = '11111111-1111-4111-8111-111111111111' and evidence_status = 'claimed' and source_type = 'manual_log' $q$,
  1, 'the visit is stored as claimed');
select pg_temp.must_fail($q$ update public.screenings set evidence_status = 'confirmed' where user_id = '11111111-1111-4111-8111-111111111111' $q$,
  '{42501}', 'a member cannot confirm a visit later');
select pg_temp.must_count($q$ select total_visits from public.v_user_hall_seals where user_id = '11111111-1111-4111-8111-111111111111' $q$,
  1, 'the hall seal view runs for a member');

select pg_temp.login('22222222-2222-4222-8222-222222222222');
select pg_temp.must_affect($q$ update public.screenings set row_zone = 'front-rows' where user_id = '11111111-1111-4111-8111-111111111111' $q$,
  0, 'a member cannot edit another member''s visit');
select pg_temp.must_affect($q$ delete from public.screenings where user_id = '11111111-1111-4111-8111-111111111111' $q$,
  0, 'a member cannot delete another member''s visit');

-- ---------------------------------------------------------------------------
-- Reviews
-- ---------------------------------------------------------------------------
select pg_temp.login('22222222-2222-4222-8222-222222222222');
select pg_temp.must_fail($q$ insert into public.experience_reviews (user_id, title_id, screening_id, headline, body) select '22222222-2222-4222-8222-222222222222', 'rls-film', screening_id, 'Borrowed visit', 'Trying to attach a review to Alice''s visit.' from public.screenings where user_id = '11111111-1111-4111-8111-111111111111' $q$,
  '{42501}', 'a review cannot point at someone else''s visit');
select pg_temp.must_fail($q$ insert into public.experience_reviews (user_id, title_id, headline, body, moderation_status) values ('22222222-2222-4222-8222-222222222222', 'rls-film', 'Hidden status', 'Trying to set moderation myself.', 'removed') $q$,
  '{42501}', 'a member cannot set moderation status');
select pg_temp.must_fail($q$ insert into public.experience_reviews (user_id, title_id, headline, body, recommended_row_zone) values ('22222222-2222-4222-8222-222222222222', 'rls-film', 'Bad zone', 'Row zone must be one of the known zones.', 'H12') $q$,
  '{23514}', 'recommended_row_zone is a zone, never a seat');
select pg_temp.must_affect($q$ insert into public.experience_reviews (user_id, title_id, auditorium_id, headline, body, picture_notes, sound_notes, recommended_row_zone) values ('22222222-2222-4222-8222-222222222222', 'rls-film', 'rls-hall', 'Sharp picture', 'The picture held up in the dark scenes.', 'Clean blacks', 'Dialogue sat forward', 'mid-rows') $q$,
  1, 'a member posts a review');
select pg_temp.must_affect($q$ update public.experience_reviews set headline = 'Edited' where user_id = '11111111-1111-4111-8111-111111111111' $q$,
  0, 'a member cannot edit another member''s review');

select pg_temp.as_owner();
update public.experience_reviews set moderation_status = 'removed' where user_id = '22222222-2222-4222-8222-222222222222';
select pg_temp.logout();
select pg_temp.must_count($q$ select count(*) from public.experience_reviews where user_id = '22222222-2222-4222-8222-222222222222' $q$,
  0, 'a removed review is hidden from visitors');
select pg_temp.login('22222222-2222-4222-8222-222222222222');
select pg_temp.must_count($q$ select count(*) from public.experience_reviews where user_id = '22222222-2222-4222-8222-222222222222' $q$,
  1, 'the author still sees their removed review');
select pg_temp.must_fail($q$ update public.experience_reviews set moderation_status = 'visible' where user_id = '22222222-2222-4222-8222-222222222222' $q$,
  '{42501}', 'an author cannot un-remove their review');
select pg_temp.as_owner();
update public.experience_reviews set moderation_status = 'visible' where user_id = '22222222-2222-4222-8222-222222222222';

-- ---------------------------------------------------------------------------
-- Scene threads and replies
-- ---------------------------------------------------------------------------
select pg_temp.login('11111111-1111-4111-8111-111111111111');
select pg_temp.must_fail($q$ insert into public.scene_discussions (user_id, title_id, scene_title, body, upvotes) values ('11111111-1111-4111-8111-111111111111', 'rls-film', 'The ending', 'What did the last shot mean?', 999) $q$,
  '{42703}', 'threads have no self-reported upvote count');
select pg_temp.must_affect($q$ insert into public.scene_discussions (user_id, title_id, scene_title, body) values ('11111111-1111-4111-8111-111111111111', 'rls-film', 'The ending', 'What did the last shot mean?') $q$,
  1, 'a member starts a thread, spoiler-gated by default');
select pg_temp.must_count($q$ select count(*) from public.scene_discussions where title_id = 'rls-film' and has_spoilers $q$, 1, 'threads default to spoilers');
select pg_temp.as_owner();
create table pg_temp.fixture_thread as select id as discussion_id from public.scene_discussions where title_id = 'rls-film';
grant select on pg_temp.fixture_thread to authenticated;

select pg_temp.login('22222222-2222-4222-8222-222222222222');
select pg_temp.must_affect($q$ insert into public.scene_replies (discussion_id, user_id, body) select id, '22222222-2222-4222-8222-222222222222', 'I read it as a goodbye.' from public.scene_discussions where title_id = 'rls-film' $q$,
  1, 'a member replies');
select pg_temp.must_fail($q$ insert into public.scene_replies (discussion_id, user_id, body) select id, '11111111-1111-4111-8111-111111111111', 'Forged reply' from public.scene_discussions where title_id = 'rls-film' $q$,
  '{42501}', 'a member cannot reply as someone else');

select pg_temp.as_owner();
update public.scene_discussions set moderation_status = 'removed' where title_id = 'rls-film';
select pg_temp.logout();
select pg_temp.must_count($q$ select count(*) from public.scene_replies $q$, 0, 'replies disappear with a removed thread');
select pg_temp.login('22222222-2222-4222-8222-222222222222');
select pg_temp.must_count($q$ select count(*) from public.scene_discussions where id = (select discussion_id from pg_temp.fixture_thread) $q$,
  0, 'a removed thread is hidden from other members');
select pg_temp.must_fail($q$ insert into public.scene_replies (discussion_id, user_id, body) select discussion_id, '22222222-2222-4222-8222-222222222222', 'Still here?' from pg_temp.fixture_thread $q$,
  '{42501}', 'nobody replies to a removed thread');
select pg_temp.as_owner();
update public.scene_discussions set moderation_status = 'visible' where title_id = 'rls-film';

-- ---------------------------------------------------------------------------
-- Media: uploads wait for review
-- ---------------------------------------------------------------------------
select pg_temp.login('11111111-1111-4111-8111-111111111111');
select pg_temp.must_fail($q$ insert into public.community_media (user_id, media_kind, storage_path, copyright_attested, moderation_status) values ('11111111-1111-4111-8111-111111111111', 'lobby_photo', '11111111-1111-4111-8111-111111111111/a.jpg', true, 'approved') $q$,
  '{42501}', 'a member cannot approve their own upload');
select pg_temp.must_fail($q$ insert into public.community_media (user_id, media_kind, storage_path, copyright_attested, exif_stripped) values ('11111111-1111-4111-8111-111111111111', 'lobby_photo', '11111111-1111-4111-8111-111111111111/a.jpg', true, true) $q$,
  '{42501}', 'a member cannot claim EXIF was stripped');
select pg_temp.must_fail($q$ insert into public.community_media (user_id, media_kind, storage_path, copyright_attested) values ('11111111-1111-4111-8111-111111111111', 'lobby_photo', '22222222-2222-4222-8222-222222222222/a.jpg', true) $q$,
  '{42501}', 'an upload lives in the member''s own folder');
select pg_temp.must_fail($q$ insert into public.community_media (user_id, media_kind, storage_path, copyright_attested) values ('11111111-1111-4111-8111-111111111111', 'lobby_photo', '11111111-1111-4111-8111-111111111111/../b/a.jpg', true) $q$,
  '{42501}', 'an upload path cannot climb out of the folder');
select pg_temp.must_fail($q$ insert into public.community_media (user_id, media_kind, storage_path, copyright_attested) values ('11111111-1111-4111-8111-111111111111', 'lobby_photo', '11111111-1111-4111-8111-111111111111/a.jpg', false) $q$,
  '{42501, 23514}', 'an upload needs the copyright attestation');
select pg_temp.must_fail($q$ insert into public.community_media (user_id, media_kind, storage_path, copyright_attested) values ('11111111-1111-4111-8111-111111111111', 'film_still', '11111111-1111-4111-8111-111111111111/a.jpg', true) $q$,
  '{23514}', 'film stills are not an allowed kind');
select pg_temp.must_affect($q$ insert into public.community_media (user_id, media_kind, storage_path, caption, copyright_attested) values ('11111111-1111-4111-8111-111111111111', 'marquee_photo', '11111111-1111-4111-8111-111111111111/a.jpg', 'The marquee at dusk', true) $q$,
  1, 'a member submits a photo');
select pg_temp.must_count($q$ select count(*) from public.community_media where user_id = '11111111-1111-4111-8111-111111111111' and moderation_status = 'pending' $q$,
  1, 'the photo waits as pending');
select pg_temp.logout();
select pg_temp.must_count($q$ select count(*) from public.community_media $q$, 0, 'visitors do not see pending photos');
select pg_temp.as_owner();
select pg_temp.must_fail($q$ update public.community_media set moderation_status = 'approved' $q$, '{23514}', 'a photo is approved only after EXIF is stripped');
update public.community_media set exif_stripped = true, moderation_status = 'approved';
select pg_temp.logout();
select pg_temp.must_count($q$ select count(*) from public.community_media $q$, 1, 'visitors see approved photos');

-- ---------------------------------------------------------------------------
-- Posting limit
-- ---------------------------------------------------------------------------
select pg_temp.login('22222222-2222-4222-8222-222222222222');
insert into public.scene_discussions (user_id, title_id, scene_title, body)
  select '22222222-2222-4222-8222-222222222222', 'rls-film', 'Thread ' || n, 'Body text for thread number ' || n from generate_series(1, 10) n;
select pg_temp.must_fail($q$ insert into public.scene_discussions (user_id, title_id, scene_title, body) values ('22222222-2222-4222-8222-222222222222', 'rls-film', 'One too many', 'This is one thread past the hourly limit.') $q$,
  '{P0001}', 'a thread past the hourly limit is refused');

select pg_temp.as_owner();
select 'RLS TESTS PASSED' as result;
rollback;
