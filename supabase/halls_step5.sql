-- Gemeinsame Hallen, Schritt 5 (Test nur für den Admin): rein additive Änderungen
alter table public.halls add column if not exists approved boolean not null default true;

-- Katalog-Ansicht: hall_id hinten anhängen (bestehende Spalten bleiben unverändert)
create or replace view public.venue_catalog as
 SELECT id, (user_id = auth.uid()) AS mine, (data ->> 'name'::text) AS name, (data ->> 'city'::text) AS city, (data ->> 'country'::text) AS country,
    (data ->> 'address'::text) AS address,
    CASE WHEN (jsonb_typeof((data -> 'lat'::text)) = 'number'::text) THEN ((data ->> 'lat'::text))::double precision ELSE NULL::double precision END AS lat,
    CASE WHEN (jsonb_typeof((data -> 'lng'::text)) = 'number'::text) THEN ((data ->> 'lng'::text))::double precision ELSE NULL::double precision END AS lng,
    CASE WHEN (jsonb_typeof((data -> 'formerNames'::text)) = 'array'::text) THEN (data -> 'formerNames'::text) ELSE NULL::jsonb END AS former,
    hall_id
   FROM venues
  WHERE ((auth.uid() IS NOT NULL) AND (approved OR (user_id = auth.uid())));

-- Neue Venue aus einer Halle übernommen (data.hallId) → Verknüpfung setzen. Greift nur, wenn hallId mitgeschickt wird.
create or replace function public.venues_hall_from_data() returns trigger
language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if new.hall_id is null and (new.data ? 'hallId') and (new.data->>'hallId') ~ '^[0-9a-f-]{36}$' then
    select id into h from public.halls where id = (new.data->>'hallId')::uuid;
    if h is not null then new.hall_id := h; end if;
  end if;
  return new;
exception when others then return new; -- darf nie das Speichern blockieren
end $$;
drop trigger if exists venues_hall_from_data on public.venues;
create trigger venues_hall_from_data before insert or update on public.venues for each row execute function public.venues_hall_from_data();

grant select on public.halls to authenticated;
revoke all on public.halls from anon;
