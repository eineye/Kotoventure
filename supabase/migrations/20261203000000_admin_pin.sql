-- ═══════════════════════════════════════════════════════════════════
-- Admin: manage members' nickname PINs (after 20261202000000_nickname_pin.sql).
-- PINs are stored only as bcrypt hashes, so nobody (not even an admin) can read a PIN.
-- An admin can see its state, unlock it, set a new PIN for the member, or remove it.
-- ═══════════════════════════════════════════════════════════════════

-- PIN state of every member that has one
create or replace function public.admin_pin_status()
returns table (user_id uuid, failed int, locked_until timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query select s.user_id, s.failed, s.locked_until, s.updated_at from profile_secrets s;
end $$;
grant execute on function public.admin_pin_status() to authenticated;

-- set a new PIN for a member (e.g. they forgot it); claims their nickname
create or replace function public.admin_set_pin(p_id uuid, p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare k text;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if p_pin !~ '^[0-9]{4}$' then raise exception 'bad_pin'; end if;
  select nickname_key into k from profiles where id = p_id;
  if k is null then raise exception 'no_nickname'; end if;
  if exists (select 1 from profiles where nickname_key = k and has_pin and id <> p_id) then raise exception 'nickname_taken'; end if;
  insert into profile_secrets (user_id, pin_hash) values (p_id, crypt(p_pin, gen_salt('bf')))
    on conflict (user_id) do update set pin_hash = excluded.pin_hash, failed = 0, locked_until = null, updated_at = now();
  update profiles set has_pin = true where id = p_id;
end $$;
grant execute on function public.admin_set_pin(uuid, text) to authenticated;

-- clear wrong-PIN attempts and the 15-minute lock
create or replace function public.admin_unlock_pin(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update profile_secrets set failed = 0, locked_until = null where user_id = p_id;
end $$;
grant execute on function public.admin_unlock_pin(uuid) to authenticated;

-- remove the PIN (the nickname is no longer protected and the account can no longer be restored)
create or replace function public.admin_clear_pin(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  delete from profile_secrets where user_id = p_id;
  update profiles set has_pin = false where id = p_id;
end $$;
grant execute on function public.admin_clear_pin(uuid) to authenticated;
