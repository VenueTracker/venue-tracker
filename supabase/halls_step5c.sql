-- Venue Tracker, Hallen-Umbau Schritt 5c: neue Venues automatisch einer Halle zuordnen
-- Sobald eine Venue freigegeben ist (vom Admin, oder automatisch weil sie eine schon freigegebene
-- Halle unverändert übernimmt), bekommt sie ihre Halle:
--   1) gleiche Halle wie eine freigegebene Venue mit gleichem Namen ganz in der Nähe,
--   2) sonst eine Halle mit gleichem (oder früherem) Namen in ca. 250 m Umkreis,
--   3) sonst wird eine neue Halle aus den Daten der Venue angelegt.
-- Nicht freigegebene oder abgelehnte Venues bekommen keine Halle. Einsätze werden nie angefasst.
-- Der Trigger heißt „venues_zz_…“, damit er NACH venues_review_guard läuft (Reihenfolge = Name).
create or replace function public.venues_hall_link() returns trigger
language plpgsql security definer set search_path = public as $$
declare nlat float8; nlng float8; nm text; hid uuid;
begin
  if new.hall_id is not null or not coalesce(new.approved,false) or coalesce(new.rejected,false) then return new; end if;
  if jsonb_typeof(new.data->'lat') <> 'number' or jsonb_typeof(new.data->'lng') <> 'number' then return new; end if;
  nm := btrim(coalesce(new.data->>'name',''));
  if length(nm) < 2 then return new; end if;
  nlat := (new.data->>'lat')::float8; nlng := (new.data->>'lng')::float8;
  begin
    select v.hall_id into hid from public.venues v
     where v.hall_id is not null and v.approved and not v.rejected and v.id <> new.id
       and lower(v.data->>'name') = lower(nm)
       and jsonb_typeof(v.data->'lat') = 'number'
       and abs((v.data->>'lat')::float8 - nlat) < 0.0015 and abs((v.data->>'lng')::float8 - nlng) < 0.0025
     limit 1;
    if hid is null then
      select h.id into hid from public.halls h
       where (lower(h.name) = lower(nm) or exists (select 1 from unnest(coalesce(h.former_names,'{}')) f where lower(f) = lower(nm)))
         and abs(h.lat - nlat) < 0.0025 and abs(h.lng - nlng) < 0.004
       order by abs(h.lat - nlat) + abs(h.lng - nlng) limit 1;
    end if;
    if hid is null then
      insert into public.halls (name, city, country, address, lat, lng, approved)
      values (nm, coalesce(new.data->>'city',''), coalesce(new.data->>'country',''), coalesce(new.data->>'address',''), nlat, nlng, true)
      returning id into hid;
    end if;
    new.hall_id := hid;
  exception when others then
    null;  -- im Zweifel ohne Halle speichern, nie das Speichern verhindern
  end;
  return new;
end $$;
drop trigger if exists venues_zz_hall_link on public.venues;
create trigger venues_zz_hall_link before insert or update on public.venues
for each row execute function public.venues_hall_link();
