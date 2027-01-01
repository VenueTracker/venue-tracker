-- Venue Tracker: gemeinsame Hallen (jede Halle genau einmal). Schritt 1: Struktur anlegen, App nutzt sie noch nicht.
create table if not exists public.halls (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null default '',
  country text not null default '',
  address text not null default '',
  lat double precision not null,
  lng double precision not null,
  former_names text[] not null default '{}',
  dir_id text,                       -- Verzeichnis-Eintrag, aus dem die Halle stammt (falls vorhanden)
  members int not null default 0,    -- wie viele Nutzer-Einträge beim Anlegen zugeordnet wurden
  needs_check boolean not null default false,
  check_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists halls_geo on public.halls (lat, lng);
alter table public.halls enable row level security;
drop policy if exists "hallen lesen" on public.halls;
create policy "hallen lesen" on public.halls for select to authenticated using (true);

alter table public.venues add column if not exists hall_id uuid references public.halls(id) on delete set null;
create index if not exists venues_hall on public.venues (hall_id);

-- Admin: berechnete Zuordnung einspielen (nur neue Tabelle + Spalte hall_id, sonst nichts)
create or replace function public.admin_halls_import(p jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare h jsonb; hid uuid; n int := 0;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then raise exception 'not allowed'; end if;
  for h in select * from jsonb_array_elements(p) loop
    insert into public.halls (name, city, country, address, lat, lng, former_names, dir_id, members, needs_check, check_note)
    values (h->>'name', coalesce(h->>'city',''), coalesce(h->>'country',''), coalesce(h->>'address',''), (h->>'lat')::float8, (h->>'lng')::float8,
            coalesce((select array_agg(x) from jsonb_array_elements_text(h->'former') x), '{}'), nullif(h->>'dir_id',''),
            coalesce(jsonb_array_length(h->'ids'),0), coalesce((h->>'check')::boolean,false), coalesce(h->>'note',''))
    returning id into hid;
    update public.venues set hall_id = hid where id in (select jsonb_array_elements_text(h->'ids'));
    n := n + 1;
  end loop;
  return n;
end $$;

-- Admin: alles wieder zurücksetzen (Nutzer-Einträge bleiben unberührt)
create or replace function public.admin_halls_reset() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then raise exception 'not allowed'; end if;
  update public.venues set hall_id = null where hall_id is not null;
  delete from public.halls where true;
end $$;

revoke all on function public.admin_halls_import(jsonb), public.admin_halls_reset() from anon, public;
grant execute on function public.admin_halls_import(jsonb), public.admin_halls_reset() to authenticated;
