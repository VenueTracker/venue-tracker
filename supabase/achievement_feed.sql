-- Venue Tracker: Errungenschaften im Tab „Freunde unterwegs“ + Daumen hoch
create table if not exists public.achievement_events (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  k text not null check (char_length(k) <= 30),
  lvl int not null check (lvl between 1 and 10),
  val numeric,
  created_at timestamptz not null default now(),
  unique (user_id, k, lvl)
);
create table if not exists public.achievement_likes (
  event_id bigint not null references public.achievement_events(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.achievement_events enable row level security;
alter table public.achievement_likes enable row level security;

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.friendships f where f.status = 'accepted'
    and least(f.requester, f.addressee) = least(a, b) and greatest(f.requester, f.addressee) = greatest(a, b));
$$;

drop policy if exists "ae eigene anlegen" on public.achievement_events;
drop policy if exists "ae lesen" on public.achievement_events;
drop policy if exists "ae eigene loeschen" on public.achievement_events;
create policy "ae eigene anlegen" on public.achievement_events for insert with check (user_id = auth.uid());
create policy "ae lesen" on public.achievement_events for select using (user_id = auth.uid() or public.are_friends(user_id, auth.uid()));
create policy "ae eigene loeschen" on public.achievement_events for delete using (user_id = auth.uid());

drop policy if exists "al anlegen" on public.achievement_likes;
drop policy if exists "al lesen" on public.achievement_likes;
drop policy if exists "al eigene loeschen" on public.achievement_likes;
create policy "al anlegen" on public.achievement_likes for insert with check (
  user_id = auth.uid() and exists (select 1 from public.achievement_events e where e.id = event_id
    and (e.user_id = auth.uid() or public.are_friends(e.user_id, auth.uid()))));
create policy "al lesen" on public.achievement_likes for select using (
  exists (select 1 from public.achievement_events e where e.id = event_id
    and (e.user_id = auth.uid() or public.are_friends(e.user_id, auth.uid()))));
create policy "al eigene loeschen" on public.achievement_likes for delete using (user_id = auth.uid());
grant select, insert, delete on public.achievement_events, public.achievement_likes to authenticated;
grant usage on sequence public.achievement_events_id_seq to authenticated;

-- Feed: Errungenschaften von Freunden (und die eigenen) der letzten Tage
create or replace function public.friend_achievements(days int default 10)
returns table (id bigint, user_id uuid, username text, avatar_url text, k text, lvl int, val numeric,
               created_at timestamptz, likes int, liked boolean, likers text[])
language sql security definer set search_path = public stable as $$
  select e.id, e.user_id, p.username, p.avatar_url, e.k, e.lvl, e.val, e.created_at,
         (select count(*)::int from public.achievement_likes l where l.event_id = e.id),
         exists (select 1 from public.achievement_likes l where l.event_id = e.id and l.user_id = auth.uid()),
         array(select p2.username from public.achievement_likes l join public.profiles p2 on p2.id = l.user_id
               where l.event_id = e.id order by l.created_at limit 10)
  from public.achievement_events e
  join public.profiles p on p.id = e.user_id
  where (e.user_id = auth.uid() or public.are_friends(e.user_id, auth.uid()))
    and e.created_at > now() - make_interval(days => least(greatest(days, 1), 60))
  order by e.created_at desc
  limit 200;
$$;
revoke all on function public.friend_achievements(int) from anon, public;
grant execute on function public.friend_achievements(int) to authenticated;

-- Daumen hoch → Benachrichtigung an den Besitzer
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('tagged','friend_request','friend_accepted','feedback','achievement','achievement_like'));
create or replace function public.notify_achievement_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare e public.achievement_events;
begin
  select * into e from public.achievement_events where id = new.event_id;
  if found and e.user_id <> new.user_id then
    insert into public.notifications (user_id, actor, type, data)
    values (e.user_id, new.user_id, 'achievement_like', jsonb_build_object('k', e.k, 'lvl', e.lvl, 'val', e.val, 'event', e.id));
  end if;
  return new;
end $$;
drop trigger if exists achievement_like_notify on public.achievement_likes;
create trigger achievement_like_notify after insert on public.achievement_likes
  for each row execute function public.notify_achievement_like();
