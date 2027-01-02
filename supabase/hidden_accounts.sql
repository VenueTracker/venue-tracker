-- Venue Tracker: versteckte Konten (z. B. Demo-Zugang für Apples App-Prüfer)
-- Ein verstecktes Konto ist für echte Nutzer unsichtbar (Suche, Vorschläge, Profile, Freundschaftsanfragen,
-- Crew-Notizen) – und sieht umgekehrt keine echten Nutzer. Versteckte Konten untereinander sehen sich (Demo-Freunde). Nur der Admin sieht es. Es selbst sieht seine eigenen Daten normal.
create table if not exists public.hidden_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default now()
);
alter table public.hidden_accounts enable row level security;   -- keine Policies: nur Funktionen (security definer) lesen die Liste
revoke all on public.hidden_accounts from anon, authenticated, public;

create or replace function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_blocks x where (x.blocker = a and x.blocked = b) or (x.blocker = b and x.blocked = a))
      or exists (select 1 from public.profiles p where p.id in (a, b) and p.banned_at is not null)
      -- NEU: versteckte Konten (nicht gegenüber sich selbst und nicht gegenüber dem Admin)
      or (a is not null and b is not null and a <> b
          and a <> '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid and b <> '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid
          -- genau eines der beiden Konten ist versteckt (zwei versteckte Demo-Konten sehen sich gegenseitig)
          and (exists (select 1 from public.hidden_accounts h where h.user_id = a))
              <> (exists (select 1 from public.hidden_accounts h where h.user_id = b)))
$$;
revoke all on function public.is_blocked(uuid, uuid) from anon, authenticated, public;
