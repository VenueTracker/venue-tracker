-- Venue Tracker, Hallen-Umbau Schritt 7: schneller laden
-- a) hall_catalog: Hallen für die Karte, mit „visited“ (war schon ein Kollege dort?) – ersetzt das
--    Nachschlagen in der kompletten Kollegen-Liste.
-- b) halls_state(): nur Anzahl + letzte Änderung – die App lädt Hallen nur neu, wenn sich etwas geändert hat.
-- c) venue_catalog_index2(p_unlinked): Kurzliste wie venue_catalog_index, optional nur Einträge ohne Halle;
--    der Fingerabdruck enthält jetzt auch die Hallen-Zuordnung.
create or replace view public.hall_catalog as
select h.id, h.name, h.city, h.country, h.address, h.lat, h.lng, h.former_names, h.updated_at,
       exists (select 1 from public.venues v where v.hall_id = h.id and v.approved and not v.rejected) as visited
from public.halls h
where h.approved and auth.uid() is not null;
revoke all on public.hall_catalog from anon, public;
grant select on public.hall_catalog to authenticated;

create or replace function public.halls_state()
returns text
language sql security definer set search_path = public stable as $$
  select count(*)::text || '|' || coalesce(max(updated_at)::text, '') || '|' ||
         (select count(*) from public.venues where hall_id is not null and approved and not rejected)::text
  from public.halls where approved and auth.uid() is not null;
$$;
revoke all on function public.halls_state() from anon, public;
grant execute on function public.halls_state() to authenticated;

create or replace function public.venue_catalog_index2(p_unlinked boolean default false)
returns text
language sql security definer set search_path = public stable as $$
  select coalesce(string_agg(id::text || ':' || left(md5(concat_ws('|',
           data->>'name', data->>'city', data->>'country', data->>'address',
           data->>'lat', data->>'lng', data->>'formerNames', hall_id::text)), 10), ',' order by id::text), '')
  from public.venues
  where auth.uid() is not null
    and approved
    and user_id <> auth.uid()
    and jsonb_typeof(data->'lat') = 'number'
    and coalesce(data->>'name', '') <> ''
    and (not p_unlinked or hall_id is null);
$$;
revoke all on function public.venue_catalog_index2(boolean) from anon, public;
grant execute on function public.venue_catalog_index2(boolean) to authenticated;
