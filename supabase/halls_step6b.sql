-- Venue Tracker, Hallen-Umbau Schritt 6b: Schalter für den Hallen-Modus aller Nutzer
-- Die App liest app_flags.halls_all. false = wie bisher (nur der Admin sieht die Hallen), true = alle.
-- Zurückschalten geht jederzeit sofort, ohne neue App-Version:
--   update public.app_flags set value = 'false' where key = 'halls_all';
create table if not exists public.app_flags (
  key text primary key,
  value jsonb not null default 'false',
  updated_at timestamptz not null default now()
);
alter table public.app_flags enable row level security;
drop policy if exists "flags lesen" on public.app_flags;
create policy "flags lesen" on public.app_flags for select to authenticated using (true);
revoke insert, update, delete on public.app_flags from anon, authenticated, public;
grant select on public.app_flags to authenticated;
insert into public.app_flags (key, value) values ('halls_all', 'false') on conflict (key) do nothing;
