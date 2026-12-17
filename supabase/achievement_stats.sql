-- Venue Tracker: Stand der Errungenschaften für Freunde sichtbar machen
-- Jedes Handy rechnet die Errungenschaften aus den eigenen Daten aus und legt hier nur die Kennzahlen ab
-- (z. B. 120 Venues, 14 Länder, 3 Jahre) – keine Venues, Einsätze oder Notizen.
-- Lesen dürfen nur man selbst und bestätigte Freunde. Kann gefahrlos mehrfach ausgeführt werden.
-- Braucht public.are_friends aus achievement_feed.sql.

create table if not exists public.achievement_stats (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  stats jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.achievement_stats enable row level security;

drop policy if exists "as lesen" on public.achievement_stats;
drop policy if exists "as eigene anlegen" on public.achievement_stats;
drop policy if exists "as eigene aendern" on public.achievement_stats;
drop policy if exists "as eigene loeschen" on public.achievement_stats;
create policy "as lesen" on public.achievement_stats for select
  using (user_id = auth.uid() or public.are_friends(user_id, auth.uid()));
create policy "as eigene anlegen" on public.achievement_stats for insert with check (user_id = auth.uid());
create policy "as eigene aendern" on public.achievement_stats for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "as eigene loeschen" on public.achievement_stats for delete using (user_id = auth.uid());

-- nur kleine Kennzahlen-Objekte zulassen (Schutz vor Missbrauch als Datenablage)
alter table public.achievement_stats drop constraint if exists achievement_stats_size;
alter table public.achievement_stats add constraint achievement_stats_size
  check (jsonb_typeof(stats) = 'object' and pg_column_size(stats) < 2000);

revoke all on public.achievement_stats from anon, public;
grant select, insert, update, delete on public.achievement_stats to authenticated;
