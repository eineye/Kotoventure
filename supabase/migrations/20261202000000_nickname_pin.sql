-- ═══════════════════════════════════════════════════════════════════
-- Nickname + 4-digit PIN: keep using the app without signing up, but be able to
-- get your progress back on another phone / after a reinstall.
--
-- * Every install still starts with an anonymous account (no sign-up).
-- * Setting a PIN "claims" the nickname: it must then be unique among PIN-protected
--   accounts (case-insensitive). Accounts without a PIN may share nicknames.
-- * restore_account(nickname, pin) moves the claimed account's progress and purchases
--   into the caller's (new anonymous) account and deletes the old one.
-- * PIN hashes live in profile_secrets, which no client can read.
-- * device_id groups accounts made on the same phone (admin member list).
-- ═══════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;

alter table public.profiles add column if not exists nickname_key text;
alter table public.profiles add column if not exists has_pin boolean not null default false;
alter table public.profiles add column if not exists device_id text;

-- nickname_key = normalised nickname (trimmed, lower case, inner spaces collapsed)
create or replace function public.nickname_key(n text) returns text
language sql immutable as $$ select nullif(lower(regexp_replace(btrim(coalesce(n, '')), '\s+', ' ', 'g')), '') $$;

create or replace function public.profiles_set_nickname_key() returns trigger
language plpgsql as $$
begin
  new.nickname_key := public.nickname_key(new.nickname);
  return new;
end $$;

drop trigger if exists profiles_nickname_key on public.profiles;
create trigger profiles_nickname_key before insert or update of nickname on public.profiles
  for each row execute function public.profiles_set_nickname_key();

update public.profiles set nickname_key = public.nickname_key(nickname) where nickname_key is null;

-- claimed (PIN-protected) nicknames are unique
create unique index if not exists profiles_claimed_nickname on public.profiles (nickname_key) where has_pin;

-- users may also set their device id
grant update (device_id) on public.profiles to authenticated;

create table if not exists public.profile_secrets (
  user_id       uuid primary key references public.profiles(id) on delete cascade,
  pin_hash      text not null,
  failed        int not null default 0,
  locked_until  timestamptz,
  updated_at    timestamptz not null default now()
);
alter table public.profile_secrets enable row level security;
-- no policies: only the security-definer functions below can read or write it
revoke all on public.profile_secrets from anon, authenticated;

-- 'free' | 'taken' (claimed by another account) | 'mine' – callable before signing in
create or replace function public.nickname_status(p_nickname text) returns text
language plpgsql stable security definer set search_path = public as $$
declare k text := public.nickname_key(p_nickname);
begin
  if k is null then return 'free'; end if;
  if exists (select 1 from profiles where nickname_key = k and has_pin and id = auth.uid()) then return 'mine'; end if;
  if exists (select 1 from profiles where nickname_key = k and has_pin) then return 'taken'; end if;
  return 'free';
end $$;
grant execute on function public.nickname_status(text) to anon, authenticated;

-- set or change the caller's PIN (claims the current nickname)
create or replace function public.set_pin(p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); k text;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if p_pin !~ '^[0-9]{4}$' then raise exception 'bad_pin'; end if;
  select nickname_key into k from profiles where id = uid;
  if k is null then raise exception 'no_nickname'; end if;
  if exists (select 1 from profiles where nickname_key = k and has_pin and id <> uid) then raise exception 'nickname_taken'; end if;
  insert into profile_secrets (user_id, pin_hash) values (uid, crypt(p_pin, gen_salt('bf')))
    on conflict (user_id) do update set pin_hash = excluded.pin_hash, failed = 0, locked_until = null, updated_at = now();
  update profiles set has_pin = true where id = uid;
end $$;
grant execute on function public.set_pin(text) to authenticated;

-- nickname changes of a PIN-protected account must stay unique (the index enforces it; this gives a clear error)
create or replace function public.change_nickname(p_nickname text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); k text := public.nickname_key(p_nickname); me boolean;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if k is null or length(btrim(p_nickname)) > 20 then raise exception 'bad_nickname'; end if;
  select has_pin into me from profiles where id = uid;
  if me and exists (select 1 from profiles where nickname_key = k and has_pin and id <> uid) then raise exception 'nickname_taken'; end if;
  update profiles set nickname = btrim(p_nickname) where id = uid;
end $$;
grant execute on function public.change_nickname(text) to authenticated;

-- Bring a PIN-protected account to this install. 5 wrong PINs lock it for 15 minutes.
-- Returns {nickname, country, party, avatar} – or {error: 'not_found' | 'wrong_pin' | 'locked' | 'banned'}
-- (errors are returned, not raised, so the failed-attempt counter is kept). Progress and purchases
-- are moved to the caller's account.
create or replace function public.restore_account(p_nickname text, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid := auth.uid();
  k text := public.nickname_key(p_nickname);
  old profiles%rowtype;
  sec profile_secrets%rowtype;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  select * into old from profiles where nickname_key = k and has_pin limit 1;
  if not found then return json_build_object('error', 'not_found'); end if;
  if old.id = uid then return json_build_object('nickname', old.nickname, 'country', old.country, 'party', old.party_type, 'avatar', old.avatar); end if;
  if old.is_banned then return json_build_object('error', 'banned'); end if;
  select * into sec from profile_secrets where user_id = old.id for update;
  if not found then return json_build_object('error', 'not_found'); end if;
  if sec.locked_until is not null and sec.locked_until > now() then return json_build_object('error', 'locked'); end if;
  if sec.pin_hash <> crypt(p_pin, sec.pin_hash) then
    update profile_secrets
       set failed = failed + 1,
           locked_until = case when failed + 1 >= 5 then now() + interval '15 minutes' else null end
     where user_id = old.id;
    return json_build_object('error', case when sec.failed + 1 >= 5 then 'locked' else 'wrong_pin' end);
  end if;

  -- progress: keep the better copy of each mission
  insert into progress (user_id, course_id, course_version, scene_index, step_index, stats, cards, phrases, best_score, plays, completed_at)
    select uid, course_id, course_version, scene_index, step_index, stats, cards, phrases, best_score, plays, completed_at
      from progress where user_id = old.id
  on conflict (user_id, course_id) do update set
    course_version = excluded.course_version, scene_index = excluded.scene_index, step_index = excluded.step_index,
    stats = excluded.stats, cards = excluded.cards, phrases = excluded.phrases,
    best_score = greatest(progress.best_score, excluded.best_score),
    plays = greatest(progress.plays, excluded.plays),
    completed_at = coalesce(progress.completed_at, excluded.completed_at)
  where coalesce(excluded.best_score, 0) >= coalesce(progress.best_score, 0);
  -- purchases
  insert into entitlements (user_id, product_id, source, store_tx_id)
    select uid, product_id, source, store_tx_id from entitlements where user_id = old.id
  on conflict (user_id, product_id) do nothing;

  -- the old account goes; this one takes its nickname, details and PIN
  delete from profile_secrets where user_id = old.id;
  delete from profiles where id = old.id;
  update profiles set nickname = old.nickname, country = old.country, party_type = old.party_type, avatar = old.avatar,
                      memo = old.memo, role = old.role, has_pin = true
   where id = uid;
  insert into profile_secrets (user_id, pin_hash) values (uid, sec.pin_hash)
    on conflict (user_id) do update set pin_hash = excluded.pin_hash, failed = 0, locked_until = null, updated_at = now();
  delete from auth.users where id = old.id;
  return json_build_object('nickname', old.nickname, 'country', old.country, 'party', old.party_type, 'avatar', old.avatar);
end $$;
grant execute on function public.restore_account(text, text) to authenticated;
