-- Venue Tracker, Hallen-Umbau Schritt 6c: „Halle hat einen neuen Namen?“ auch für gemeinsame Hallen
-- Basis: admin_rename_apply (halls_step5b) und admin_rename_list (venue_rename.sql), je ergänzt.
-- Nutzer meldet einen neuen Namen für eine gemeinsame Halle (auch ohne eigenen Eintrag dort).
-- Die Meldung landet wie bisher bei „Neue Namen“ im Admin-Bereich; venue_id = 'h_' + Hallen-ID.
create or replace function public.request_hall_rename(p_hall_id uuid, p_new_name text, p_note text default '')
returns bigint
language plpgsql security definer set search_path = public as $$
declare h record; nn text := btrim(regexp_replace(coalesce(p_new_name,''), '\s+', ' ', 'g')); rid bigint; vid text;
begin
  if auth.uid() is null then raise exception 'Bitte anmelden'; end if;
  select * into h from public.halls where id = p_hall_id and approved;
  if not found then raise exception 'Halle nicht gefunden'; end if;
  if length(nn) < 2 or length(nn) > 120 then raise exception 'Bitte einen gültigen Namen eingeben'; end if;
  if lower(nn) = lower(h.name) then raise exception 'Das ist schon der aktuelle Name'; end if;
  if (select count(*) from public.venue_renames where user_id = auth.uid() and status = 'open') >= 10 then
    raise exception 'Du hast schon 10 offene Meldungen – bitte warte, bis sie geprüft sind';
  end if;
  vid := 'h_' || h.id::text;
  select id into rid from public.venue_renames where user_id = auth.uid() and status = 'open' and venue_id = vid limit 1;
  if rid is not null then
    update public.venue_renames set new_name = nn, note = left(coalesce(p_note,''), 300), created_at = now() where id = rid;
    return rid;
  end if;
  insert into public.venue_renames (user_id, venue_id, old_name, new_name, city, country, lat, lng, note)
  values (auth.uid(), vid, h.name, nn, h.city, h.country, h.lat, h.lng, left(coalesce(p_note,''), 300))
  returning id into rid;
  return rid;
end $$;
revoke all on function public.request_hall_rename(uuid, text, text) from anon, public;
grant execute on function public.request_hall_rename(uuid, text, text) to authenticated;

create or replace function public.admin_rename_apply(p_id bigint, p_name text)
returns int
language plpgsql security definer set search_path = public as $$
declare r record; nn text := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g')); n int; m int; q record; hid uuid;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then raise exception 'Nur für den Admin'; end if;
  select * into r from public.venue_renames where id = p_id and status = 'open';
  if not found then raise exception 'Meldung nicht gefunden oder schon erledigt'; end if;
  if length(nn) < 2 or length(nn) > 120 then raise exception 'Bitte einen gültigen Namen eingeben'; end if;
  update public.venues v
     set data = v.data || jsonb_build_object('name', nn,
           'formerNames', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
               select distinct on (lower(x)) x from jsonb_array_elements_text(
                 coalesce(case when jsonb_typeof(v.data->'formerNames') = 'array' then v.data->'formerNames' end, '[]'::jsonb)
                 || to_jsonb(array[v.data->>'name'])) as t(x)
               where lower(x) <> lower(nn)) s)),
         updated_at = now()
   where lower(v.data->>'name') = lower(r.old_name)
     and lower(coalesce(v.data->>'city','')) = lower(coalesce(r.city,''))
     and not v.rejected   -- abgelehnte (private) Einträge nicht anfassen, sonst würden sie freigegeben
     and (r.lat is null or jsonb_typeof(v.data->'lat') <> 'number'
          or (abs((v.data->>'lat')::float8 - r.lat) < 0.006 and abs((v.data->>'lng')::float8 - r.lng) < 0.009));
  get diagnostics n = row_count;
  -- NEU (Hallen): gehört die gemeldete Venue zu einer gemeinsamen Halle, wird die Halle umbenannt
  -- und alle Einträge dieser Halle bekommen den neuen Namen (alter Name bleibt als früherer Name).
  if r.venue_id like 'h\_%' then
    select h.id into hid from public.halls h where h.id::text = substr(r.venue_id,3);   -- Meldung direkt zu einer Halle
  else
    select v.hall_id into hid from public.venues v where v.id::text = r.venue_id;
  end if;
  if hid is not null then
    update public.halls h
       set former_names = (select coalesce(array_agg(x order by x), '{}') from (
             select distinct on (lower(x)) x from unnest(coalesce(h.former_names,'{}') || array[h.name, r.old_name]) as t(x)
             where x is not null and lower(x) <> lower(nn)) s),
           name = nn, updated_at = now()
     where h.id = hid;
    update public.venues v
       set data = v.data || jsonb_build_object('name', nn,
             'formerNames', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
                 select distinct on (lower(x)) x from jsonb_array_elements_text(
                   coalesce(case when jsonb_typeof(v.data->'formerNames') = 'array' then v.data->'formerNames' end, '[]'::jsonb)
                   || to_jsonb(array[v.data->>'name'])) as t(x)
                 where lower(x) <> lower(nn)) s)),
           updated_at = now()
     where v.hall_id = hid and not v.rejected and lower(coalesce(v.data->>'name','')) <> lower(nn);
    get diagnostics m = row_count;
    n := n + m;
  end if;
  -- diese und gleichlautende offene Meldungen anderer Nutzer erledigen + Bescheid geben
  for q in select * from public.venue_renames
            where status = 'open' and lower(old_name) = lower(r.old_name)
              and lower(coalesce(city,'')) = lower(coalesce(r.city,'')) loop
    update public.venue_renames set status = 'done', final_name = nn, handled_at = now() where id = q.id;
    insert into public.notifications (user_id, actor, type, data)
    values (q.user_id, auth.uid(), 'venue_rename', jsonb_build_object(
      'ok', true, 'old', q.old_name, 'new', nn, 'asked', q.new_name, 'city', q.city, 'venue_id', q.venue_id));
  end loop;
  return n;
end $$;
revoke all on function public.admin_rename_apply(bigint, text) from anon, public;
grant execute on function public.admin_rename_apply(bigint, text) to authenticated;

create or replace function public.admin_rename_list()
returns table (id bigint, user_id uuid, username text, venue_id text, old_name text, new_name text,
               city text, country text, lat float8, lng float8, note text, created_at timestamptz, affected int)
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then raise exception 'Nur für den Admin'; end if;
  return query
  select r.id, r.user_id, p.username, r.venue_id, r.old_name, r.new_name, r.city, r.country, r.lat, r.lng, r.note, r.created_at,
         greatest(
         (select count(*)::int from public.venues v
           where v.hall_id is not null and not v.rejected
             and v.hall_id = case when r.venue_id like 'h\_%' then nullif(substr(r.venue_id,3),'')::uuid
                                  else (select x.hall_id from public.venues x where x.id::text = r.venue_id) end),
         (select count(*)::int from public.venues v
           where not v.rejected and lower(v.data->>'name') = lower(r.old_name)
             and lower(coalesce(v.data->>'city','')) = lower(coalesce(r.city,''))
             and (r.lat is null or jsonb_typeof(v.data->'lat') <> 'number'
                  or (abs((v.data->>'lat')::float8 - r.lat) < 0.006 and abs((v.data->>'lng')::float8 - r.lng) < 0.009))))
  from public.venue_renames r left join public.profiles p on p.id = r.user_id
  where r.status = 'open'
  order by r.created_at;
end $$;
revoke all on function public.admin_rename_list() from anon, public;
grant execute on function public.admin_rename_list() to authenticated;
