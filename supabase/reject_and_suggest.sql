-- Venue Tracker: Venue mit Begründung ablehnen + „Kollegen, die du kennen könntest“

-- 1) neuer Benachrichtigungs-Typ „venue_rejected“ (alle schon vorhandenen Typen bleiben erlaubt)
do $$
declare t text;
begin
  select string_agg(quote_literal(x), ',') into t from (
    select unnest(array['tagged','friend_request','friend_accepted','feedback','achievement',
                        'achievement_like','venue_check','venue_rename','venue_rejected']) as x
    union
    select distinct type from public.notifications
  ) s;
  alter table public.notifications drop constraint if exists notifications_type_check;
  execute 'alter table public.notifications add constraint notifications_type_check check (type in (' || t || '))';
end $$;

-- 2) Ablehnen mit Nachricht an den Nutzer (nur Admin)
create or replace function public.admin_venue_reject(p_ids text[], p_msg text)
returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; v record;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then
    raise exception 'Nur für den Admin';
  end if;
  for v in select id::text as id, user_id, data from public.venues where id::text = any(p_ids) loop
    update public.venues set approved = false, rejected = true, review_note = null where id::text = v.id;
    insert into public.notifications (user_id, actor, type, data)
    values (v.user_id, auth.uid(), 'venue_rejected', jsonb_build_object(
      'venue_id', v.id, 'venue_name', v.data->>'name', 'city', v.data->>'city',
      'msg', left(coalesce(p_msg, ''), 600)));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.admin_venue_reject(text[], text) from anon, public;
grant execute on function public.admin_venue_reject(text[], text) to authenticated;

-- 3) Vorschläge: Freunde deiner Freunde, mit denen du noch nichts zu tun hast (nach Zahl gemeinsamer Freunde)
create or replace function public.friend_suggestions(lim int default 8)
returns table (id uuid, username text, avatar_url text, mutual int, names text[])
language sql security definer set search_path = public stable as $$
  with mine as (
    select case when f.requester = auth.uid() then f.addressee else f.requester end as fid
    from public.friendships f
    where f.status = 'accepted' and auth.uid() in (f.requester, f.addressee)
  ), fof as (
    select case when f.requester = m.fid then f.addressee else f.requester end as cid, m.fid
    from public.friendships f join mine m on m.fid in (f.requester, f.addressee)
    where f.status = 'accepted'
  ), cand as (
    select o.cid, count(distinct o.fid)::int as mutual, array_agg(distinct o.fid) as fids
    from fof o
    where o.cid <> auth.uid()
      and not exists (select 1 from public.friendships x
                      where least(x.requester, x.addressee) = least(o.cid, auth.uid())
                        and greatest(x.requester, x.addressee) = greatest(o.cid, auth.uid()))
    group by o.cid
  )
  select p.id, p.username, p.avatar_url, c.mutual,
         (select (array_agg(pp.username order by pp.username))[1:3] from public.profiles pp where pp.id = any(c.fids))
  from cand c join public.profiles p on p.id = c.cid
  where auth.uid() is not null and p.username is not null
  order by c.mutual desc, p.username
  limit least(greatest(coalesce(lim, 8), 1), 20);
$$;
revoke all on function public.friend_suggestions(int) from anon, public;
grant execute on function public.friend_suggestions(int) to authenticated;
