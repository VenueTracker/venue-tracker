-- Venue Tracker: Nutzer blockieren und melden (für App Store / Google Play nötig)

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array['achievement','achievement_like','feedback','friend_accepted','friend_request','nearby','tagged','venue_check','venue_rejected','venue_rename','user_report']));

-- 1) Blockierungen
create table if not exists public.user_blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.user_blocks enable row level security;
drop policy if exists "eigene blockierungen lesen" on public.user_blocks;
create policy "eigene blockierungen lesen" on public.user_blocks for select using (blocker = auth.uid());

-- nur intern (in anderen Funktionen), nicht von außen abfragbar
create or replace function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_blocks x where (x.blocker = a and x.blocked = b) or (x.blocker = b and x.blocked = a))
$$;
revoke all on function public.is_blocked(uuid, uuid) from anon, authenticated, public;

create or replace function public.block_user(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or uid is null or uid = auth.uid() then return; end if;
  insert into public.user_blocks (blocker, blocked) values (auth.uid(), uid) on conflict do nothing;
  -- Freundschaft / offene Anfragen beenden
  delete from public.friendships where least(requester, addressee) = least(uid, auth.uid()) and greatest(requester, addressee) = greatest(uid, auth.uid());
  -- Benachrichtigungen von dieser Person entfernen
  delete from public.notifications where user_id = auth.uid() and actor = uid;
end $$;

create or replace function public.unblock_user(uid uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.user_blocks where blocker = auth.uid() and blocked = uid
$$;

create or replace function public.my_blocks() returns table (id uuid, username text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.avatar_url from public.user_blocks b join public.profiles p on p.id = b.blocked
  where b.blocker = auth.uid() order by p.username
$$;

-- keine neuen Freundschaften zwischen blockierten Personen (auch nicht über Einladungslinks)
create or replace function public.friendships_block_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_blocked(new.requester, new.addressee) then raise exception 'blocked'; end if;
  return new;
end $$;
drop trigger if exists friendships_block_guard on public.friendships;
create trigger friendships_block_guard before insert or update on public.friendships
  for each row execute function public.friendships_block_guard();

-- 2) Melden → landet im Feedback-Postfach + Benachrichtigung an den Admin
create or replace function public.report_user(uid uuid, reason text, msg text default '') returns text
language plpgsql security definer set search_path = public as $$
declare me text; them text;
begin
  if auth.uid() is null or uid is null or uid = auth.uid() then return 'invalid'; end if;
  if (select count(*) from public.feedback f where f.user_id = auth.uid() and f.message like '[Meldung]%' and f.created_at > now() - interval '1 day') >= 10 then return 'limit'; end if;
  select username into me from public.profiles where id = auth.uid();
  select username into them from public.profiles where id = uid;
  if them is null then return 'invalid'; end if;
  reason := left(coalesce(reason, ''), 80); msg := left(coalesce(msg, ''), 1000);
  insert into public.feedback (user_id, username, message, info)
  values (auth.uid(), coalesce(me, ''), '[Meldung] ' || them || ' – ' || reason || case when msg <> '' then E'\n' || msg else '' end,
          json_build_object('reported_id', uid, 'reported_name', them, 'reason', reason)::text);
  insert into public.notifications (user_id, actor, type, data)
  values ('5186785d-03ec-49e9-abd7-cce104db65a8', auth.uid(), 'user_report', jsonb_build_object('reported_id', uid, 'reported_name', them, 'reason', reason));
  return 'ok';
end $$;

revoke all on function public.block_user(uuid), public.unblock_user(uuid), public.my_blocks(), public.report_user(uuid, text, text) from anon, public;
grant execute on function public.block_user(uuid), public.unblock_user(uuid), public.my_blocks(), public.report_user(uuid, text, text) to authenticated;

-- 3) Blockierte tauchen nirgends mehr auf (Suche, Vorschläge, Freunde von Freunden, Profil)
create or replace function public.search_users(q text) returns table (id uuid, username text)
language sql stable security definer set search_path to 'public' as $function$
  select p.id, p.username from public.profiles p
  where auth.uid() is not null and p.id <> auth.uid() and char_length(q) >= 2 and lower(p.username) like '%' || lower(q) || '%'
    and not public.is_blocked(p.id, auth.uid())
  order by (lower(p.username) = lower(q)) desc, (lower(p.username) like lower(q) || '%') desc, p.username limit 20;
$function$;

create or replace function public.friend_suggestions(lim integer default 8)
returns table (id uuid, username text, avatar_url text, mutual integer, names text[])
language sql stable security definer set search_path to 'public' as $function$
  with mine as (
    select case when f.requester = auth.uid() then f.addressee else f.requester end as fid
    from public.friendships f where f.status = 'accepted' and auth.uid() in (f.requester, f.addressee)
  ), fof as (
    select case when f.requester = m.fid then f.addressee else f.requester end as cid, m.fid
    from public.friendships f join mine m on m.fid in (f.requester, f.addressee) where f.status = 'accepted'
  ), cand as (
    select o.cid, count(distinct o.fid)::int as mutual, array_agg(distinct o.fid) as fids from fof o
    where o.cid <> auth.uid() and not exists (select 1 from public.friendships x
      where least(x.requester, x.addressee) = least(o.cid, auth.uid()) and greatest(x.requester, x.addressee) = greatest(o.cid, auth.uid()))
    group by o.cid
  )
  select p.id, p.username, p.avatar_url, c.mutual,
         (select (array_agg(pp.username order by pp.username))[1:3] from public.profiles pp where pp.id = any(c.fids))
  from cand c join public.profiles p on p.id = c.cid
  where auth.uid() is not null and p.username is not null and not public.is_blocked(p.id, auth.uid())
  order by c.mutual desc, p.username limit least(greatest(coalesce(lim, 8), 1), 20);
$function$;

create or replace function public.crew_suggestions()
returns table (id uuid, username text, avatar_url text, mutual integer, same_trade boolean, same_company boolean)
language sql stable security definer set search_path to 'public' as $function$
  with me as (select p.trades, lower(trim(p.company)) as company from public.profiles p where p.id = auth.uid()),
  mine as (select case when f.requester = auth.uid() then f.addressee else f.requester end as fid
           from public.friendships f where f.status = 'accepted' and auth.uid() in (f.requester, f.addressee)),
  known as (select case when f.requester = auth.uid() then f.addressee else f.requester end as uid
            from public.friendships f where auth.uid() in (f.requester, f.addressee)),
  fof as (select case when f.requester = m.fid then f.addressee else f.requester end as uid, count(*)::int as n
          from public.friendships f join mine m on m.fid in (f.requester, f.addressee) where f.status = 'accepted' group by 1)
  select p.id, p.username, p.avatar_url, coalesce(fof.n, 0), coalesce(p.trades && (select trades from me), false),
         coalesce((select company from me) <> '' and lower(trim(p.company)) = (select company from me), false)
  from public.profiles p left join fof on fof.uid = p.id
  where auth.uid() is not null and p.id <> auth.uid() and p.id not in (select uid from known)
    and not public.is_blocked(p.id, auth.uid())
    and (coalesce(fof.n, 0) > 0 or coalesce(p.trades && (select trades from me), false)
         or ((select company from me) <> '' and lower(trim(p.company)) = (select company from me)))
  order by (coalesce(fof.n, 0) * 3 + case when (select company from me) <> '' and lower(trim(p.company)) = (select company from me) then 4 else 0 end
            + case when p.trades && (select trades from me) then 2 else 0 end) desc, p.username
  limit 30;
$function$;

create or replace function public.friends_of(uid uuid) returns table (id uuid, username text, avatar_url text, my_status text)
language sql stable security definer set search_path to 'public' as $function$
  with allowed as (
    select 1 where auth.uid() is not null and (uid = auth.uid() or exists (
      select 1 from public.friendships f where f.status = 'accepted'
        and least(f.requester, f.addressee) = least(uid, auth.uid()) and greatest(f.requester, f.addressee) = greatest(uid, auth.uid())))
  ), theirs as (
    select case when f.requester = uid then f.addressee else f.requester end as fid
    from public.friendships f where f.status = 'accepted' and uid in (f.requester, f.addressee)
  )
  select p.id, p.username, p.avatar_url,
         coalesce((select case when m.status = 'accepted' then 'friend' when m.requester = auth.uid() then 'sent' else 'received' end
                   from public.friendships m where least(m.requester, m.addressee) = least(p.id, auth.uid())
                     and greatest(m.requester, m.addressee) = greatest(p.id, auth.uid())), 'none')
  from theirs t join public.profiles p on p.id = t.fid
  where exists (select 1 from allowed) and p.id <> auth.uid() and not public.is_blocked(p.id, auth.uid())
  order by p.username;
$function$;

create or replace function public.get_profile(uid uuid)
returns table (id uuid, username text, avatar_url text, trades text[], quals text[], hometown text, bio text,
               is_friend boolean, venues int, gigs int, countries int, current_tour text, instagram text,
               employment text, company text, tours int, banner text)
language plpgsql stable security definer set search_path to 'public' as $function$
declare ok boolean;
begin
  if auth.uid() is null then return; end if;
  if uid <> auth.uid() and public.is_blocked(uid, auth.uid()) then return; end if;
  ok := uid = auth.uid() or exists (select 1 from public.friendships f where f.status = 'accepted'
          and least(f.requester, f.addressee) = least(uid, auth.uid()) and greatest(f.requester, f.addressee) = greatest(uid, auth.uid()));
  return query
  select p.id, p.username, p.avatar_url,
         case when ok then p.trades end, case when ok then p.quals end,
         case when ok then p.hometown end, case when ok then p.bio end,
         ok and uid <> auth.uid(),
         case when ok then (select count(*)::int from public.venues v where v.user_id = uid) end,
         case when ok then (select coalesce(sum(case when jsonb_typeof(v.data->'gigs') = 'array' then jsonb_array_length(v.data->'gigs') else 0 end), 0)::int
                            from public.venues v where v.user_id = uid) end,
         case when ok then (select count(distinct v.data->>'country')::int from public.venues v where v.user_id = uid) end,
         case when ok then p.current_tour end,
         case when ok then p.instagram end,
         case when ok then p.employment end,
         case when ok then p.company end,
         case when ok then (select count(*)::int from (
            select trim(g->>'production') as prod, count(*) as n, bool_or(g->>'kind' = 'tour') as t,
                   bool_and(coalesce(g->>'kind','') = 'single') as s
            from public.venues v, jsonb_array_elements(case when jsonb_typeof(v.data->'gigs') = 'array' then v.data->'gigs' else '[]'::jsonb end) g
            where v.user_id = uid and coalesce(trim(g->>'production'), '') <> '' group by 1) x
            where x.t or (x.n >= 2 and not x.s)) end,
         case when ok then p.banner end
  from public.profiles p where p.id = uid;
end $function$;
