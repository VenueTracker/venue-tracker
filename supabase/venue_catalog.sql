-- Venue Tracker: gemeinsame Venue-Karte
-- Alle angemeldeten Nutzer sehen Name und Ort aller Venues.
-- Einsätze, Produktionen und Notizen bleiben privat.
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
where auth.uid() is not null;

revoke all on public.venue_catalog from anon, public;
grant select on public.venue_catalog to authenticated;
