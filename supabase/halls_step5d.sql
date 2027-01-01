-- Venue Tracker, Hallen-Umbau Schritt 5d: Admin-Werkzeuge ziehen die gemeinsame Halle mit
-- Basis: admin_venue_update und admin_venue_merge aus admin_venues.sql (unverändert), ergänzt um den Hallen-Teil.
create or replace function public.admin_venue_update(p_id text, p jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare patch jsonb; hid uuid; oldname text;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then
    raise exception 'Nur für den Admin';
  end if;
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into patch
  from jsonb_each(p) where key in ('name','city','country','address','lat','lng','coordSrc');
  select hall_id, data->>'name' into hid, oldname from public.venues where id::text = p_id;
  update public.venues set data = data || patch, updated_at = now() where id::text = p_id;
  -- NEU (Hallen): hängt die Venue an einer gemeinsamen Halle, wird die Halle mitkorrigiert
  if hid is not null then
    update public.halls h set
      name    = coalesce(nullif(btrim(patch->>'name'),''), h.name),
      city    = coalesce(patch->>'city', h.city),
      country = coalesce(patch->>'country', h.country),
      address = coalesce(patch->>'address', h.address),
      lat     = case when jsonb_typeof(patch->'lat') = 'number' then (patch->>'lat')::float8 else h.lat end,
      lng     = case when jsonb_typeof(patch->'lng') = 'number' then (patch->>'lng')::float8 else h.lng end,
      former_names = case when nullif(btrim(patch->>'name'),'') is not null and lower(btrim(patch->>'name')) <> lower(h.name)
                          then (select coalesce(array_agg(x order by x), '{}') from (
                                  select distinct on (lower(x)) x from unnest(h.former_names || array[h.name]) t(x)
                                  where lower(x) <> lower(btrim(patch->>'name'))) q)
                          else h.former_names end,
      updated_at = now()
    where h.id = hid;
  end if;
end $$;

create or replace function public.admin_venue_merge(p_master text, p_others text[])
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  m record; o record; k record; g jsonb; merged jsonb; canon jsonb; nts text;
  renamed int := 0; removed int := 0; owner uuid; keep_id text;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then
    raise exception 'Nur für den Admin';
  end if;
  select * into m from public.venues where id::text = p_master;
  if not found then raise exception 'Haupt-Venue nicht gefunden'; end if;
  canon := jsonb_strip_nulls(jsonb_build_object(
    'name', m.data->'name', 'city', m.data->'city', 'country', m.data->'country',
    'address', m.data->'address', 'lat', m.data->'lat', 'lng', m.data->'lng', 'coordSrc', m.data->'coordSrc'));

  -- 1) Name, Ort und Punkt angleichen
  update public.venues set data = data || canon, updated_at = now()
  where id::text = any(p_others) and id::text <> p_master;
  get diagnostics renamed = row_count;
  -- NEU (Hallen): alle zusammengeführten Einträge gehören danach zur Halle der Haupt-Venue
  if m.hall_id is not null then
    update public.venues set hall_id = m.hall_id where id::text = any(p_others) and id::text <> p_master;
  end if;

  -- 2) pro Nutzer nur eine Venue behalten
  for owner in
    select v.user_id from public.venues v
    where v.id::text = any(p_others) or v.id::text = p_master
    group by v.user_id having count(*) > 1
  loop
    select v.id::text into keep_id from public.venues v
    where v.user_id = owner and (v.id::text = any(p_others) or v.id::text = p_master)
    order by (v.id::text = p_master) desc,
             case when jsonb_typeof(v.data->'gigs') = 'array' then jsonb_array_length(v.data->'gigs') else 0 end desc
    limit 1;
    select * into k from public.venues where id::text = keep_id;
    merged := case when jsonb_typeof(k.data->'gigs') = 'array' then k.data->'gigs' else '[]'::jsonb end;
    nts := coalesce(k.data->>'notes', '');
    for o in select * from public.venues v
             where v.user_id = owner and v.id::text <> keep_id and (v.id::text = any(p_others) or v.id::text = p_master)
    loop
      if jsonb_typeof(o.data->'gigs') = 'array' then
        for g in select * from jsonb_array_elements(o.data->'gigs') loop
          if not exists (select 1 from jsonb_array_elements(merged) x
                         where x->>'date' is not distinct from g->>'date'
                           and lower(coalesce(x->>'production','')) = lower(coalesce(g->>'production',''))) then
            merged := merged || jsonb_build_array(g);
          end if;
        end loop;
      end if;
      if coalesce(o.data->>'notes','') <> '' and position(o.data->>'notes' in nts) = 0 then
        nts := case when nts = '' then o.data->>'notes' else nts || E'\n\n' || (o.data->>'notes') end;
      end if;
      delete from public.venues where id = o.id;
      removed := removed + 1;
    end loop;
    update public.venues set data = data || jsonb_build_object('gigs', merged, 'notes', nts), updated_at = now()
    where id::text = keep_id;
  end loop;

  return jsonb_build_object('renamed', renamed, 'removed', removed);
end $$;

revoke all on function public.admin_venue_update(text, jsonb) from anon, public;
revoke all on function public.admin_venue_merge(text, text[]) from anon, public;
grant execute on function public.admin_venue_update(text, jsonb) to authenticated;
grant execute on function public.admin_venue_merge(text, text[]) to authenticated;
