-- Venue Tracker: Namensänderungen von Hallen
-- Nutzer melden einen neuen Namen (z. B. „Barclaycard Arena“ → „Barclays Arena“). Erst wenn der Admin
-- bestätigt, wird die Halle bei ALLEN Nutzern umbenannt. Der alte Name bleibt als „früherer Name“
-- gespeichert, damit die Suche die Halle auch darunter noch findet. Einsätze bleiben unverändert.
-- Kann gefahrlos mehrfach ausgeführt werden.

-- 1) Meldungen
create table if not exists public.venue_renames (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  venue_id text not null,
  old_name text not null,
  new_name text not null,
  city text,
  country text,
  lat float8,
  lng float8,
  note text,
  status text not null default 'open' check (status in ('open','done','rejected')),
  final_name text,
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
create index if not exists venue_renames_open on public.venue_renames (status, created_at);
alter table public.venue_renames enable row level security;
drop policy if exists "eigene lesen" on public.venue_renames;
create policy "eigene lesen" on public.venue_renames for select using (auth.uid() = user_id);
-- Schreiben nur über die Funktionen unten
revoke insert, update, delete on public.venue_renames from anon, authenticated, public;
grant select on public.venue_renames to authenticated;

-- 2) Benachrichtigung „Name übernommen / nicht übernommen“
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('tagged','friend_request','friend_accepted','feedback','achievement','achievement_like','venue_check','venue_rename'));

-- 3) Nutzer meldet neuen Namen (nur für Hallen, die er sehen darf: eigene oder freigegebene)
create or replace function public.request_venue_rename(p_venue_id text, p_new_name text, p_note text default '')
returns bigint
language plpgsql security definer set search_path = public as $$
declare v record; nn text := btrim(regexp_replace(coalesce(p_new_name,''), '\s+', ' ', 'g')); rid bigint;
begin
  if auth.uid() is null then raise exception 'Bitte anmelden'; end if;
  select * into v from public.venues where id::text = p_venue_id and (user_id = auth.uid() or approved);
  if not found then raise exception 'Venue nicht gefunden'; end if;
  if length(nn) < 2 or length(nn) > 120 then raise exception 'Bitte einen gültigen Namen eingeben'; end if;
  if lower(nn) = lower(v.data->>'name') then raise exception 'Das ist schon der aktuelle Name'; end if;
  if (select count(*) from public.venue_renames where user_id = auth.uid() and status = 'open') >= 10 then
    raise exception 'Du hast schon 10 offene Meldungen – bitte warte, bis sie geprüft sind';
  end if;
  -- dieselbe Meldung nicht doppelt
  select id into rid from public.venue_renames
   where user_id = auth.uid() and status = 'open' and lower(old_name) = lower(v.data->>'name')
     and lower(coalesce(city,'')) = lower(coalesce(v.data->>'city','')) limit 1;
  if rid is not null then
    update public.venue_renames set new_name = nn, note = left(coalesce(p_note,''), 300), created_at = now() where id = rid;
    return rid;
  end if;
  insert into public.venue_renames (user_id, venue_id, old_name, new_name, city, country, lat, lng, note)
  values (auth.uid(), p_venue_id, v.data->>'name', nn, v.data->>'city', v.data->>'country',
          case when jsonb_typeof(v.data->'lat') = 'number' then (v.data->>'lat')::float8 end,
          case when jsonb_typeof(v.data->'lng') = 'number' then (v.data->>'lng')::float8 end,
          left(coalesce(p_note,''), 300))
  returning id into rid;
  return rid;
end $$;
revoke all on function public.request_venue_rename(text, text, text) from anon, public;
grant execute on function public.request_venue_rename(text, text, text) to authenticated;

-- 4) Admin: offene Meldungen mit Benutzernamen und Zahl der betroffenen Einträge
drop function if exists public.admin_rename_list();
create function public.admin_rename_list()
returns table (id bigint, user_id uuid, username text, venue_id text, old_name text, new_name text,
               city text, country text, lat float8, lng float8, note text, created_at timestamptz, affected int)
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then raise exception 'Nur für den Admin'; end if;
  return query
  select r.id, r.user_id, p.username, r.venue_id, r.old_name, r.new_name, r.city, r.country, r.lat, r.lng, r.note, r.created_at,
         (select count(*)::int from public.venues v
           where not v.rejected and lower(v.data->>'name') = lower(r.old_name)
             and lower(coalesce(v.data->>'city','')) = lower(coalesce(r.city,''))
             and (r.lat is null or jsonb_typeof(v.data->'lat') <> 'number'
                  or (abs((v.data->>'lat')::float8 - r.lat) < 0.006 and abs((v.data->>'lng')::float8 - r.lng) < 0.009)))
  from public.venue_renames r left join public.profiles p on p.id = r.user_id
  where r.status = 'open'
  order by r.created_at;
end $$;
revoke all on function public.admin_rename_list() from anon, public;
grant execute on function public.admin_rename_list() to authenticated;

-- 5) Admin übernimmt: alle Einträge dieser Halle (gleicher Name + Stadt, Punkt bis ~600 m entfernt) umbenennen
create or replace function public.admin_rename_apply(p_id bigint, p_name text)
returns int
language plpgsql security definer set search_path = public as $$
declare r record; nn text := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g')); n int; q record;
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

-- 6) Admin lehnt ab (optional mit Begründung)
create or replace function public.admin_rename_reject(p_id bigint, p_msg text default '')
returns int
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then raise exception 'Nur für den Admin'; end if;
  select * into r from public.venue_renames where id = p_id and status = 'open';
  if not found then return 0; end if;
  update public.venue_renames set status = 'rejected', handled_at = now() where id = p_id;
  insert into public.notifications (user_id, actor, type, data)
  values (r.user_id, auth.uid(), 'venue_rename', jsonb_build_object(
    'ok', false, 'old', r.old_name, 'new', r.new_name, 'city', r.city, 'venue_id', r.venue_id, 'msg', left(coalesce(p_msg,''), 400)));
  return 1;
end $$;
revoke all on function public.admin_rename_reject(bigint, text) from anon, public;
grant execute on function public.admin_rename_reject(bigint, text) to authenticated;

-- 7) Gemeinsame Karte: frühere Namen mitliefern (für die Suche), Rest unverändert
create or replace view public.venue_catalog as
select
  id,
  (user_id = auth.uid()) as mine,
  data->>'name'    as name,
  data->>'city'    as city,
  data->>'country' as country,
  data->>'address' as address,
  case when jsonb_typeof(data->'lat') = 'number' then (data->>'lat')::float8 end as lat,
  case when jsonb_typeof(data->'lng') = 'number' then (data->>'lng')::float8 end as lng,
  case when jsonb_typeof(data->'formerNames') = 'array' then data->'formerNames' end as former
from public.venues
where auth.uid() is not null and (approved or user_id = auth.uid());

revoke all on public.venue_catalog from anon, public;
grant select on public.venue_catalog to authenticated;
