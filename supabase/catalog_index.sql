-- Venue Tracker: schneller Start – Kurzliste (ID + Fingerabdruck) aller Kollegen-Venues.
-- Die App lädt danach nur die Venues komplett, die neu sind oder sich geändert haben.
create or replace function public.venue_catalog_index()
returns text
language sql security definer set search_path = public stable as $$
  select coalesce(string_agg(id::text || ':' || left(md5(concat_ws('|',
           data->>'name', data->>'city', data->>'country', data->>'address',
           data->>'lat', data->>'lng', data->>'formerNames')), 10), ',' order by id::text), '')
  from public.venues
  where auth.uid() is not null
    and approved
    and user_id <> auth.uid()
    and jsonb_typeof(data->'lat') = 'number'
    and coalesce(data->>'name', '') <> '';
$$;
revoke all on function public.venue_catalog_index() from anon, public;
grant execute on function public.venue_catalog_index() to authenticated;
