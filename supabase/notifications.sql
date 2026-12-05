-- Venue Tracker: Benachrichtigungen (in der App)
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,   -- Empfänger
  actor uuid not null default auth.uid() references auth.users(id) on delete cascade, -- Auslöser
  type text not null check (type in ('tagged','friend_request','friend_accepted')),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(),
  read_at timestamptz
);
create index if not exists notifications_user on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
drop policy if exists "eigene lesen" on public.notifications;
drop policy if exists "eigene als gelesen markieren" on public.notifications;
drop policy if exists "eigene loeschen" on public.notifications;
drop policy if exists "freunde markieren" on public.notifications;
create policy "eigene lesen" on public.notifications for select using (auth.uid() = user_id);
create policy "eigene als gelesen markieren" on public.notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "eigene loeschen" on public.notifications for delete using (auth.uid() = user_id);
-- „Mit dabei“-Hinweis darf man nur an bestätigte Freunde schicken
create policy "freunde markieren" on public.notifications for insert with check (
  actor = auth.uid() and type = 'tagged' and exists (
    select 1 from public.friendships f where f.status = 'accepted'
      and ((f.requester = auth.uid() and f.addressee = user_id) or (f.addressee = auth.uid() and f.requester = user_id))));
grant select, insert, update, delete on public.notifications to authenticated;

-- Freundschaftsanfrage / angenommen → automatisch benachrichtigen
create or replace function public.notify_friendship()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, actor, type) values (new.addressee, new.requester, 'friend_request');
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status <> 'accepted' then
    insert into public.notifications (user_id, actor, type) values (new.requester, new.addressee, 'friend_accepted');
  end if;
  return new;
end $$;
drop trigger if exists friendship_notify on public.friendships;
create trigger friendship_notify after insert or update on public.friendships
  for each row execute function public.notify_friendship();

-- Meine Benachrichtigungen mit Benutzernamen
create or replace function public.my_notifications()
returns table (id bigint, type text, data jsonb, created_at timestamptz, read_at timestamptz, actor uuid, username text)
language sql security definer set search_path = public stable as $$
  select n.id, n.type, n.data, n.created_at, n.read_at, n.actor, p.username
  from public.notifications n left join public.profiles p on p.id = n.actor
  where n.user_id = auth.uid()
  order by n.created_at desc limit 50;
$$;
revoke all on function public.my_notifications() from anon, public;
grant execute on function public.my_notifications() to authenticated;
