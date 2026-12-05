-- Venue Tracker: Verzeichnis großer Veranstaltungsorte (für alle lesbar, nur Admin darf pflegen)
create table if not exists public.venue_directory (
  id text primary key,
  name text not null,
  city text not null,
  country text not null,
  address text default '',
  lat float8 not null,
  lng float8 not null,
  kind text default 'venue',
  updated_at timestamptz default now()
);
alter table public.venue_directory enable row level security;
drop policy if exists "alle lesen" on public.venue_directory;
drop policy if exists "admin pflegt" on public.venue_directory;
create policy "alle lesen" on public.venue_directory for select using (auth.uid() is not null);
create policy "admin pflegt" on public.venue_directory for all
  using (auth.uid() = '5186785d-03ec-49e9-abd7-cce104db65a8')
  with check (auth.uid() = '5186785d-03ec-49e9-abd7-cce104db65a8');
grant select, insert, update, delete on public.venue_directory to authenticated;
