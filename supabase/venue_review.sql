-- Venue Tracker: neue Venues erst nach Prüfung durch den Admin für alle sichtbar
-- Jeder kann sofort Venues anlegen und für sich nutzen. In der gemeinsamen Karte, den Vorschlägen
-- und beim Tour-Import der anderen erscheinen sie erst, wenn Maximilian sie freigegeben hat.
-- Kann gefahrlos mehrfach ausgeführt werden.

-- 1) Spalten: approved (freigegeben) und rejected (abgelehnt = bleibt privat beim Nutzer)
do $$ begin
  if not exists (select 1 from information_schema.columns
                 where table_schema='public' and table_name='venues' and column_name='approved') then
    alter table public.venues add column approved boolean not null default true;   -- alles Bisherige gilt als geprüft
    alter table public.venues alter column approved set default false;              -- alles Neue muss geprüft werden
  end if;
end $$;
alter table public.venues add column if not exists rejected boolean not null default false;

-- 2) Schutz: Nutzer können „approved“ nicht selbst setzen. Wer Name, Stadt oder Kartenpunkt ändert, muss neu geprüft werden.
--    Übernimmt jemand eine schon freigegebene Venue unverändert (gleicher Name, gleiche Stadt, gleicher Punkt), ist sie sofort frei.
create or replace function public.venues_review_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  is_admin boolean := auth.uid() = '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid;
  nlat float8; nlng float8; known boolean := false;
begin
  if is_admin then if tg_op = 'INSERT' then new.approved := true; end if; return new; end if;  -- Admin-Venues gelten als geprüft
  if auth.uid() is null then return new; end if;                -- interne Wartung
  if tg_op = 'UPDATE'
     and (new.data->>'name') is not distinct from (old.data->>'name')
     and (new.data->>'city') is not distinct from (old.data->>'city')
     and (new.data->'lat')   is not distinct from (old.data->'lat')
     and (new.data->'lng')   is not distinct from (old.data->'lng') then
    new.approved := old.approved; new.rejected := old.rejected;   -- nur Einsätze/Notizen geändert
    return new;
  end if;
  if jsonb_typeof(new.data->'lat') = 'number' and jsonb_typeof(new.data->'lng') = 'number' then
    nlat := (new.data->>'lat')::float8; nlng := (new.data->>'lng')::float8;
    select exists (
      select 1 from public.venues v
      where v.approved and v.id <> new.id
        and lower(v.data->>'name') = lower(new.data->>'name')
        and lower(coalesce(v.data->>'city','')) = lower(coalesce(new.data->>'city',''))
        and jsonb_typeof(v.data->'lat') = 'number'
        and abs((v.data->>'lat')::float8 - nlat) < 0.0015
        and abs((v.data->>'lng')::float8 - nlng) < 0.0025
    ) into known;
  end if;
  new.approved := known;
  new.rejected := false;
  return new;
end $$;

drop trigger if exists venues_review_guard on public.venues;
create trigger venues_review_guard before insert or update on public.venues
for each row execute function public.venues_review_guard();

-- 3) Gemeinsame Karte: fremde Venues nur, wenn freigegeben (eigene immer)
create or replace view public.venue_catalog as
select
  id,
  (user_id = auth.uid()) as mine,
  data->>'name'    as name,
  data->>'city'    as city,
  data->>'country' as country,
  data->>'address' as address,
  case when jsonb_typeof(data->'lat') = 'number' then (data->>'lat')::float8 end as lat,
  case when jsonb_typeof(data->'lng') = 'number' then (data->>'lng')::float8 end as lng
from public.venues
where auth.uid() is not null and (approved or user_id = auth.uid());

revoke all on public.venue_catalog from anon, public;
grant select on public.venue_catalog to authenticated;

-- 4) Admin-Liste mit Prüfstatus
drop function if exists public.admin_venue_list(text);
create function public.admin_venue_list(q text default '')
returns table (id text, user_id uuid, username text, name text, city text, country text, address text,
               lat float8, lng float8, gigs int, approved boolean, rejected boolean)
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then
    raise exception 'Nur für den Admin';
  end if;
  return query
  select v.id::text, v.user_id, p.username,
         v.data->>'name', v.data->>'city', v.data->>'country', v.data->>'address',
         case when jsonb_typeof(v.data->'lat') = 'number' then (v.data->>'lat')::float8 end,
         case when jsonb_typeof(v.data->'lng') = 'number' then (v.data->>'lng')::float8 end,
         case when jsonb_typeof(v.data->'gigs') = 'array' then jsonb_array_length(v.data->'gigs') else 0 end,
         v.approved, v.rejected
  from public.venues v
  left join public.profiles p on p.id = v.user_id
  where coalesce(q, '') = ''
     or (v.data->>'name') ilike '%' || q || '%'
     or (v.data->>'city') ilike '%' || q || '%';
end $$;
revoke all on function public.admin_venue_list(text) from anon, public;
grant execute on function public.admin_venue_list(text) to authenticated;

-- 5) Freigeben / Ablehnen (abgelehnt = bleibt nur für den Nutzer sichtbar)
create or replace function public.admin_venue_review(p_ids text[], p_ok boolean)
returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then
    raise exception 'Nur für den Admin';
  end if;
  update public.venues set approved = p_ok, rejected = not p_ok where id::text = any(p_ids);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.admin_venue_review(text[], boolean) from anon, public;
grant execute on function public.admin_venue_review(text[], boolean) to authenticated;

-- 6) Was der Admin bearbeitet oder zusammenführt, ist damit geprüft
create or replace function public.venues_admin_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() = '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid and tg_op = 'UPDATE'
     and new.data is distinct from old.data and new.approved is not distinct from old.approved then
    new.approved := true; new.rejected := false;
  end if;
  return new;
end $$;
drop trigger if exists venues_admin_touch on public.venues;
create trigger venues_admin_touch before update on public.venues
for each row execute function public.venues_admin_touch();

-- Kontrolle: wie viele warten auf Prüfung?
select count(*) as zu_pruefen from public.venues where not approved and not rejected;
