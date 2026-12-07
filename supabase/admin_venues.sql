-- Venue Tracker: Admin darf Venues aller Nutzer bearbeiten und zusammenführen (nur Maximilian)
-- Einsätze bleiben beim jeweiligen Nutzer; geändert werden nur Name, Ort und Kartenpunkt.

create or replace function public.admin_venue_list(q text default '')
returns table (id text, user_id uuid, username text, name text, city text, country text, address text,
               lat float8, lng float8, gigs int)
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
         case when jsonb_typeof(v.data->'gigs') = 'array' then jsonb_array_length(v.data->'gigs') else 0 end
  from public.venues v
  left join public.profiles p on p.id = v.user_id
  where coalesce(q, '') = ''
     or (v.data->>'name') ilike '%' || q || '%'
     or (v.data->>'city') ilike '%' || q || '%';
end $$;

create or replace function public.admin_venue_update(p_id text, p jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare patch jsonb;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then
    raise exception 'Nur für den Admin';
  end if;
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into patch
  from jsonb_each(p) where key in ('name','city','country','address','lat','lng','coordSrc');
  update public.venues set data = data || patch, updated_at = now() where id::text = p_id;
end $$;

-- Zusammenführen: alle Venues bekommen Name/Ort/Kartenpunkt der Haupt-Venue.
-- Hat ein Nutzer dabei mehrere davon, werden seine Einsätze in eine Venue übernommen und die übrigen gelöscht.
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

revoke all on function public.admin_venue_list(text) from anon, public;
revoke all on function public.admin_venue_update(text, jsonb) from anon, public;
revoke all on function public.admin_venue_merge(text, text[]) from anon, public;
grant execute on function public.admin_venue_list(text) to authenticated;
grant execute on function public.admin_venue_update(text, jsonb) to authenticated;
grant execute on function public.admin_venue_merge(text, text[]) to authenticated;
