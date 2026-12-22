-- Venue Tracker: Admin kann Nutzer sperren (und wieder entsperren)
alter table public.profiles add column if not exists banned_at timestamptz;
alter table public.profiles add column if not exists ban_reason text not null default '';

-- Gesperrte gelten für alle als „blockiert“ → tauchen nirgends mehr auf
create or replace function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_blocks x where (x.blocker = a and x.blocked = b) or (x.blocker = b and x.blocked = a))
      or exists (select 1 from public.profiles p where p.id in (a, b) and p.banned_at is not null)
$$;
revoke all on function public.is_blocked(uuid, uuid) from anon, authenticated, public;

create or replace function public.admin_ban_user(uid uuid, reason text default '') returns text
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then raise exception 'not allowed'; end if;
  if uid is null or uid = auth.uid() then return 'invalid'; end if;
  update public.profiles set banned_at = now(), ban_reason = left(coalesce(reason, ''), 300) where id = uid;
  -- Anmelden nicht mehr möglich, laufende Sitzungen beenden
  update auth.users set banned_until = now() + interval '100 years' where id = uid;
  delete from auth.sessions where user_id = uid;
  delete from public.friendships where requester = uid or addressee = uid;
  delete from public.notifications where actor = uid;
  return 'ok';
end $$;

create or replace function public.admin_unban_user(uid uuid) returns text
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then raise exception 'not allowed'; end if;
  update public.profiles set banned_at = null, ban_reason = '' where id = uid;
  update auth.users set banned_until = null where id = uid;
  return 'ok';
end $$;

create or replace function public.admin_banned_list() returns table (id uuid, username text, banned_at timestamptz, ban_reason text)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.banned_at, p.ban_reason from public.profiles p
  where auth.uid() = '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid and p.banned_at is not null order by p.banned_at desc
$$;

revoke all on function public.admin_ban_user(uuid, text), public.admin_unban_user(uuid), public.admin_banned_list() from anon, public;
grant execute on function public.admin_ban_user(uuid, text), public.admin_unban_user(uuid), public.admin_banned_list() to authenticated;
