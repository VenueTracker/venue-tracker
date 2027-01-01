-- Venue Tracker, Hallen-Umbau Schritt 5b: Namensfreigabe ändert auch die gemeinsame Halle.
-- Basis ist admin_rename_apply aus venue_rename.sql (unverändert), ergänzt um den Hallen-Teil.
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
  select v.hall_id into hid from public.venues v where v.id::text = r.venue_id;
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
