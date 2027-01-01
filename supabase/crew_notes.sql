-- Venue Tracker: Crew-Notizen (Infos von Kolleg*innen für Kolleg*innen) – Testphase, in der App erst nur für den Admin sichtbar
create table if not exists public.crew_facts (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default '',
  city text not null default '',
  lat double precision not null,
  lng double precision not null,
  field text not null,
  value text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists crew_facts_geo on public.crew_facts (lat, lng);
create table if not exists public.crew_votes (
  fact_id bigint not null references public.crew_facts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  vote smallint not null check (vote in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (fact_id, user_id)
);
alter table public.crew_facts enable row level security;
alter table public.crew_votes enable row level security;
-- kein direkter Zugriff, alles über die Funktionen unten

-- erlaubte Felder und Antworten (Freitext nur beim Tipp)
create or replace function public.crew_field_ok(f text, v text) returns boolean language sql immutable as $$
  select case f
    when 'ladezone' then v = any(array['Rampe','LKW-Docks','Ebenerdig','Lastenaufzug','Kran'])
    when 'docks' then v = any(array['1','2','3','4+'])
    when 'sattelzug' then v = any(array['Ja','Nein'])
    when 'nl_park' then v = any(array['Ja','Nein','Nur nach Absprache'])
    when 'nl_strom' then v = any(array['Keiner','16 A','32 A','63 A'])
    when 'strom' then v = any(array['32 A','63 A','125 A','250 A','Powerlock'])
    when 'rigging' then v = any(array['Ja','Nein'])
    when 'rig_hoehe' then case when v ~ '^\d{1,2}(\.\d{1,2})?$' then v::numeric between 2 and 60 else false end
    when 'catering' then v = any(array['Vor Ort','Extern','Keins'])
    when 'duschen' then v = any(array['Ja','Nein'])
    when 'wlan' then v = any(array['Ja','Nein'])
    when 'tip' then char_length(btrim(v)) between 3 and 200
    else false end
$$;

-- war ich dort? (eigene Venue mit mindestens einem Einsatz im Umkreis von ~250 m)
create or replace function public.crew_was_there(p_lat double precision, p_lng double precision) returns date
language sql stable security definer set search_path = public as $$
  select max((g->>'date')::date) from public.venues v, jsonb_array_elements(case when jsonb_typeof(v.data->'gigs')='array' then v.data->'gigs' else '[]'::jsonb end) g
  where v.user_id = auth.uid() and (v.data->>'lat') is not null and (g->>'date') ~ '^\d{4}-\d{2}-\d{2}$'
    and abs((v.data->>'lat')::float8 - p_lat) < 0.003 and abs((v.data->>'lng')::float8 - p_lng) < 0.005
    and sqrt(power(((v.data->>'lat')::float8 - p_lat) * 111.32, 2) + power(((v.data->>'lng')::float8 - p_lng) * 111.32 * cos(radians(p_lat)), 2)) < 0.25
$$;

create or replace function public.crew_facts_near(p_lat double precision, p_lng double precision)
returns table (id bigint, name text, city text, lat double precision, lng double precision, field text, value text,
               created_at timestamptz, username text, mine boolean, ok int, no int, my_vote smallint)
language sql stable security definer set search_path = public as $$
  select f.id, f.name, f.city, f.lat, f.lng, f.field, f.value, f.created_at, p.username, f.user_id = auth.uid(),
         (select count(*)::int from public.crew_votes x where x.fact_id = f.id and x.vote = 1),
         (select count(*)::int from public.crew_votes x where x.fact_id = f.id and x.vote = -1),
         (select x.vote from public.crew_votes x where x.fact_id = f.id and x.user_id = auth.uid())
  from public.crew_facts f left join public.profiles p on p.id = f.user_id
  where auth.uid() is not null and not f.hidden
    and abs(f.lat - p_lat) < 0.004 and abs(f.lng - p_lng) < 0.006
    and not public.is_blocked(f.user_id, auth.uid())
  order by f.created_at desc limit 300
$$;

create or replace function public.crew_fact_add(p_lat double precision, p_lng double precision, p_name text, p_city text, p_field text, p_value text)
returns text language plpgsql security definer set search_path = public as $$
declare ex bigint;
begin
  if auth.uid() is null then return 'login'; end if;
  if public.crew_was_there(p_lat, p_lng) is null then return 'not_there'; end if;
  p_value := btrim(coalesce(p_value, ''));
  if not public.crew_field_ok(p_field, p_value) then return 'invalid'; end if;
  if (select count(*) from public.crew_facts where user_id = auth.uid() and created_at > now() - interval '1 day') >= 60 then return 'limit'; end if;
  -- gleiche Person, gleiches Feld, gleicher Ort → alte Angabe ersetzen (außer bei Tipps)
  if p_field <> 'tip' then
    select id into ex from public.crew_facts where user_id = auth.uid() and field = p_field and not hidden
      and abs(lat - p_lat) < 0.002 and abs(lng - p_lng) < 0.003 order by created_at desc limit 1;
    if ex is not null then
      if (select value from public.crew_facts where id = ex) = p_value then return 'same'; end if;
      delete from public.crew_facts where id = ex;
    end if;
  end if;
  insert into public.crew_facts (user_id, name, city, lat, lng, field, value)
  values (auth.uid(), left(coalesce(p_name, ''), 160), left(coalesce(p_city, ''), 80), p_lat, p_lng, p_field, p_value);
  return 'ok';
end $$;

create or replace function public.crew_fact_vote(p_id bigint, p_vote smallint) returns text
language plpgsql security definer set search_path = public as $$
declare f record; okc int; noc int;
begin
  if auth.uid() is null then return 'login'; end if;
  select * into f from public.crew_facts where id = p_id;
  if not found or f.hidden then return 'gone'; end if;
  if f.user_id = auth.uid() then return 'own'; end if;
  if public.crew_was_there(f.lat, f.lng) is null then return 'not_there'; end if;
  if p_vote = 0 then delete from public.crew_votes where fact_id = p_id and user_id = auth.uid();
  else insert into public.crew_votes (fact_id, user_id, vote) values (p_id, auth.uid(), p_vote)
       on conflict (fact_id, user_id) do update set vote = excluded.vote, created_at = now(); end if;
  select count(*) filter (where vote = 1), count(*) filter (where vote = -1) into okc, noc from public.crew_votes where fact_id = p_id;
  -- deutlich „stimmt nicht“ → automatisch gelöscht, keine Prüfung durch den Admin
  if noc >= 3 and noc >= okc * 2 then delete from public.crew_facts where id = p_id; return 'deleted'; end if;
  return 'ok';
end $$;

create or replace function public.crew_fact_delete(p_id bigint) returns text
language sql security definer set search_path = public as $$
  delete from public.crew_facts where id = p_id and (user_id = auth.uid() or auth.uid() = '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid) returning 'ok'
$$;

revoke all on function public.crew_was_there(double precision, double precision), public.crew_facts_near(double precision, double precision),
  public.crew_fact_add(double precision, double precision, text, text, text, text), public.crew_fact_vote(bigint, smallint), public.crew_fact_delete(bigint) from anon, public;
grant execute on function public.crew_was_there(double precision, double precision), public.crew_facts_near(double precision, double precision),
  public.crew_fact_add(double precision, double precision, text, text, text, text), public.crew_fact_vote(bigint, smallint), public.crew_fact_delete(bigint) to authenticated;
