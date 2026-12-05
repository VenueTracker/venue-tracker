-- Venue Tracker: Benutzer suchen & Freundschaften

create table if not exists public.friendships (
  id bigint generated always as identity primary key,
  requester uuid not null references auth.users(id) on delete cascade,
  addressee uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz default now(),
  check (requester <> addressee)
);
-- pro Paar nur eine Freundschaft/Anfrage, egal in welche Richtung
create unique index if not exists friendships_pair on public.friendships
  (least(requester, addressee), greatest(requester, addressee));

alter table public.friendships enable row level security;
drop policy if exists "eigene sehen" on public.friendships;
drop policy if exists "anfragen" on public.friendships;
drop policy if exists "annehmen" on public.friendships;
drop policy if exists "loeschen" on public.friendships;
create policy "eigene sehen" on public.friendships for select
  using (auth.uid() in (requester, addressee));
create policy "anfragen" on public.friendships for insert
  with check (auth.uid() = requester and status = 'pending');
create policy "annehmen" on public.friendships for update
  using (auth.uid() = addressee) with check (auth.uid() = addressee and status = 'accepted');
create policy "loeschen" on public.friendships for delete
  using (auth.uid() in (requester, addressee));
grant select, insert, update, delete on public.friendships to authenticated;

-- Benutzer suchen (liefert nur Benutzernamen, nichts anderes)
create or replace function public.search_users(q text)
returns table (id uuid, username text)
language sql security definer set search_path = public stable as $$
  select p.id, p.username from public.profiles p
  where auth.uid() is not null and p.id <> auth.uid()
    and char_length(q) >= 2 and lower(p.username) like '%' || lower(q) || '%'
  order by (lower(p.username) = lower(q)) desc, (lower(p.username) like lower(q) || '%') desc, p.username
  limit 20;
$$;
revoke all on function public.search_users(text) from anon, public;
grant execute on function public.search_users(text) to authenticated;

-- Meine Freunde und Anfragen mit Benutzernamen
create or replace function public.my_friends()
returns table (friendship_id bigint, other_id uuid, username text, status text, incoming boolean)
language sql security definer set search_path = public stable as $$
  select f.id,
         case when f.requester = auth.uid() then f.addressee else f.requester end,
         p.username, f.status, (f.addressee = auth.uid())
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee)
  order by f.status, p.username;
$$;
revoke all on function public.my_friends() from anon, public;
grant execute on function public.my_friends() to authenticated;
