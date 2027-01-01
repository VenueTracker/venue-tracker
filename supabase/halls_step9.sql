-- Venue Tracker, Hallen-Umbau Schritt 9: Hallen-Verwaltung im Admin-Bereich (nur Admin)
-- a) admin_hall_list: alle Hallen mit Anzahl Einträge / Nutzer / Crew-Notizen
-- b) admin_hall_entries: welche Nutzer-Einträge hängen an einer Halle
-- c) admin_hall_merge: doppelte Hallen zusammenlegen (Einträge, Crew-Notizen, Meldungen, alte Namen wandern mit)
-- d) admin_venue_set_hall: einen Eintrag einer anderen (oder einer neuen) Halle zuordnen
-- Einsätze und Namen der Nutzer-Einträge werden NIE verändert, nur die Zuordnung.

create or replace function public.admin_hall_list()
returns table (id uuid, name text, city text, country text, address text, lat float8, lng float8, former_names text[],
               dir_id text, entries int, users int, crew int)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then raise exception 'Nur für den Admin'; end if;
  return query
  select h.id, h.name, h.city, h.country, h.address, h.lat, h.lng, h.former_names, h.dir_id,
         coalesce(v.n,0)::int, coalesce(v.u,0)::int, coalesce(c.n,0)::int
  from public.halls h
  left join (select hall_id, count(*) n, count(distinct user_id) u from public.venues where hall_id is not null and not rejected group by hall_id) v on v.hall_id = h.id
  left join (select hall_id, count(*) n from public.crew_facts where hall_id is not null and not hidden group by hall_id) c on c.hall_id = h.id
  order by h.name;
end $$;

create or replace function public.admin_hall_entries(p_hall uuid)
returns table (id text, user_id uuid, username text, name text, city text, gigs int, approved boolean, rejected boolean, crew int)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then raise exception 'Nur für den Admin'; end if;
  return query
  select v.id::text, v.user_id, p.username, v.data->>'name', v.data->>'city',
         case when jsonb_typeof(v.data->'gigs') = 'array' then jsonb_array_length(v.data->'gigs') else 0 end,
         v.approved, v.rejected,
         (select count(*)::int from public.crew_facts f where f.hall_id = p_hall and f.user_id = v.user_id and not f.hidden)
  from public.venues v left join public.profiles p on p.id = v.user_id
  where v.hall_id = p_hall
  order by 6 desc, 3;
end $$;

create or replace function public.admin_hall_merge(p_target uuid, p_others uuid[])
returns jsonb
language plpgsql security definer set search_path = public as $$
declare t record; o record; nv int := 0; nc int := 0; nh int := 0; x int; fn text[];
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then raise exception 'Nur für den Admin'; end if;
  select * into t from public.halls where id = p_target;
  if not found then raise exception 'Ziel-Halle nicht gefunden'; end if;
  fn := coalesce(t.former_names, '{}');
  for o in select * from public.halls where id = any(p_others) and id <> p_target loop
    update public.venues set hall_id = p_target where hall_id = o.id;            get diagnostics x = row_count; nv := nv + x;
    update public.crew_facts set hall_id = p_target, name = t.name, city = t.city where hall_id = o.id; get diagnostics x = row_count; nc := nc + x;
    update public.venue_renames set venue_id = 'h_' || p_target::text where venue_id = 'h_' || o.id::text;
    fn := fn || o.name || coalesce(o.former_names, '{}');
    if t.dir_id is null and o.dir_id is not null then update public.halls set dir_id = o.dir_id where id = p_target; t.dir_id := o.dir_id; end if;
    delete from public.halls where id = o.id; nh := nh + 1;
  end loop;
  update public.halls set former_names = (select coalesce(array_agg(y order by y), '{}') from (
           select distinct on (lower(y)) y from unnest(fn) as s(y) where y is not null and btrim(y) <> '' and lower(y) <> lower(t.name)) q),
         updated_at = now()
   where id = p_target;
  return jsonb_build_object('halls', nh, 'entries', nv, 'crew', nc);
end $$;

-- p_hall = null → aus dem Eintrag eine neue, eigene Halle machen
create or replace function public.admin_venue_set_hall(p_venue text, p_hall uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v record; old uuid; nid uuid; moved int;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then raise exception 'Nur für den Admin'; end if;
  select * into v from public.venues where id::text = p_venue;
  if not found then raise exception 'Eintrag nicht gefunden'; end if;
  old := v.hall_id;
  if p_hall is null then
    if jsonb_typeof(v.data->'lat') <> 'number' or jsonb_typeof(v.data->'lng') <> 'number' then raise exception 'Der Eintrag hat keinen Kartenpunkt'; end if;
    insert into public.halls (name, city, country, address, lat, lng, approved)
    values (btrim(coalesce(v.data->>'name','')), coalesce(v.data->>'city',''), coalesce(v.data->>'country',''), coalesce(v.data->>'address',''),
            (v.data->>'lat')::float8, (v.data->>'lng')::float8, true)
    returning id into nid;
  else
    select id into nid from public.halls where id = p_hall;
    if nid is null then raise exception 'Halle nicht gefunden'; end if;
  end if;
  if old is not distinct from nid then return nid; end if;
  update public.venues set hall_id = nid where id = v.id;
  -- Crew-Notizen dieses Nutzers wandern mit, wenn er sonst keinen Eintrag mehr in der alten Halle hat
  if old is not null and not exists (select 1 from public.venues x where x.hall_id = old and x.user_id = v.user_id) then
    update public.crew_facts f set hall_id = nid, name = h.name, city = h.city from public.halls h
     where h.id = nid and f.hall_id = old and f.user_id = v.user_id;
  end if;
  update public.halls set updated_at = now() where id in (old, nid);
  return nid;
end $$;

revoke all on function public.admin_hall_list(), public.admin_hall_entries(uuid), public.admin_hall_merge(uuid, uuid[]), public.admin_venue_set_hall(text, uuid) from anon, public;
grant execute on function public.admin_hall_list(), public.admin_hall_entries(uuid), public.admin_hall_merge(uuid, uuid[]), public.admin_venue_set_hall(text, uuid) to authenticated;
