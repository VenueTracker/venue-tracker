-- Venue Tracker, Hallen-Umbau Schritt 6a: Absicherung vor dem Umschalten für alle
-- a) Speichern per upsert legt nie leere Hallen an (Insert-Trigger läuft auch für vorhandene Einträge).
-- b) Neue Venues mit dem Namen einer gemeinsamen Halle am selben Ort werden ihr zugeordnet und sind
--    sofort freigegeben (wie bisher beim Übernehmen einer Kollegen-Venue).
-- c) Wird ein Kartenpunkt weit weg verschoben, löst sich die Zuordnung (nach Freigabe neue Zuordnung).
-- Basis: venues_hall_from_data (halls_step5), venues_review_guard (venue_review), venues_hall_link (5c).
create or replace function public.venues_hall_from_data() returns trigger
language plpgsql security definer set search_path = public as $$
declare h uuid; nlat float8; nlng float8; nm text; hl record;
begin
  -- Speichern per upsert: für einen schon vorhandenen Eintrag erledigt das der UPDATE-Teil
  if tg_op = 'INSERT' and exists (select 1 from public.venues where id = new.id) then return new; end if;
  if jsonb_typeof(new.data->'lat') = 'number' and jsonb_typeof(new.data->'lng') = 'number' then
    nlat := (new.data->>'lat')::float8; nlng := (new.data->>'lng')::float8;
  end if;
  -- schon zugeordnet: bleibt so – außer der Kartenpunkt wurde weit (> ca. 250 m) weg verschoben
  if new.hall_id is not null then
    if tg_op = 'UPDATE' and nlat is not null
       and ((new.data->'lat') is distinct from (old.data->'lat') or (new.data->'lng') is distinct from (old.data->'lng')) then
      select lat, lng into hl from public.halls where id = new.hall_id;
      if found and (abs(hl.lat - nlat) >= 0.0025 or abs(hl.lng - nlng) >= 0.004) then
        new.hall_id := null;
      else
        return new;
      end if;
    else
      return new;
    end if;
  end if;
  -- 1) die App nennt die Halle (beim Übernehmen aus der Karte), Punkt höchstens ca. 1 km entfernt
  if (new.data ? 'hallId') and (new.data->>'hallId') ~ '^[0-9a-f-]{36}$' then
    select id into h from public.halls where id = (new.data->>'hallId')::uuid
      and (nlat is null or (abs(lat - nlat) < 0.01 and abs(lng - nlng) < 0.015));
    if h is not null then new.hall_id := h; return new; end if;
  end if;
  -- 2) gleicher (oder früherer) Hallenname in ca. 250 m Umkreis
  nm := btrim(coalesce(new.data->>'name',''));
  if nlat is not null and length(nm) >= 2 then
    select x.id into h from public.halls x
     where x.approved
       and (lower(x.name) = lower(nm) or exists (select 1 from unnest(coalesce(x.former_names,'{}')) f where lower(f) = lower(nm)))
       and abs(x.lat - nlat) < 0.0025 and abs(x.lng - nlng) < 0.004
     order by abs(x.lat - nlat) + abs(x.lng - nlng) limit 1;
    if h is not null then new.hall_id := h; end if;
  end if;
  return new;
exception when others then return new; -- darf nie das Speichern blockieren
end $$;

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
  -- NEU (Hallen): gleicher Name wie eine freigegebene gemeinsame Halle (oder einer ihrer früheren Namen)
  -- am selben Ort = bekannt, also sofort frei – auch wenn noch keine Kopie genau so heißt.
  if not known and new.hall_id is not null and nlat is not null then
    select exists (
      select 1 from public.halls h
      where h.id = new.hall_id and h.approved
        and (lower(h.name) = lower(new.data->>'name')
             or exists (select 1 from unnest(coalesce(h.former_names,'{}')) f where lower(f) = lower(new.data->>'name')))
        and abs(h.lat - nlat) < 0.0025 and abs(h.lng - nlng) < 0.004
    ) into known;
  end if;
  new.approved := known;
  new.rejected := false;
  return new;
end $$;

create or replace function public.venues_hall_link() returns trigger
language plpgsql security definer set search_path = public as $$
declare nlat float8; nlng float8; nm text; hid uuid;
begin
  -- Speichern per upsert: für einen schon vorhandenen Eintrag erledigt das der UPDATE-Teil (sonst entstünden leere Hallen)
  if tg_op = 'INSERT' and exists (select 1 from public.venues where id = new.id) then return new; end if;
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
