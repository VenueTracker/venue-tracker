-- Venue Tracker, Hallen-Umbau Schritt 8: Crew-Notizen gehören fest zu EINER Halle
-- Bisher: alles im Umkreis von ~200 m. Jetzt: nur die Halle, in der die Notiz eingetragen wurde –
-- egal wie nah eine andere Halle ist. Eintragen/Bewerten darf, wer in GENAU dieser Halle einen Einsatz hat.
alter table public.crew_facts add column if not exists hall_id uuid references public.halls(id) on delete set null;
create index if not exists crew_facts_hall on public.crew_facts (hall_id);

-- vorhandene Notizen: Halle der eigenen Venue des Autors mit gleichem Namen am selben Ort
update public.crew_facts f set hall_id = (
  select v.hall_id from public.venues v
   where v.user_id = f.user_id and v.hall_id is not null and lower(v.data->>'name') = lower(f.name)
     and abs((v.data->>'lat')::float8 - f.lat) < 0.003 and abs((v.data->>'lng')::float8 - f.lng) < 0.005
   limit 1)
where f.hall_id is null;

-- war ich in GENAU dieser Halle? (eigene Venue dieser Halle mit mindestens einem Einsatz)
create or replace function public.crew_was_there_hall(p_hall uuid) returns date
language sql stable security definer set search_path = public as $$
  select max((g->>'date')::date) from public.venues v,
         jsonb_array_elements(case when jsonb_typeof(v.data->'gigs')='array' then v.data->'gigs' else '[]'::jsonb end) g
  where v.user_id = auth.uid() and v.hall_id = p_hall and (g->>'date') ~ '^\d{4}-\d{2}-\d{2}$'
$$;

create or replace function public.crew_facts_hall(p_hall uuid)
returns table (id bigint, name text, city text, lat double precision, lng double precision, field text, value text,
               created_at timestamptz, username text, mine boolean, ok int, no int, my_vote smallint)
language sql stable security definer set search_path = public as $$
  select f.id, f.name, f.city, f.lat, f.lng, f.field, f.value, f.created_at, p.username, f.user_id = auth.uid(),
         (select count(*)::int from public.crew_votes x where x.fact_id = f.id and x.vote = 1),
         (select count(*)::int from public.crew_votes x where x.fact_id = f.id and x.vote = -1),
         (select x.vote from public.crew_votes x where x.fact_id = f.id and x.user_id = auth.uid())
  from public.crew_facts f left join public.profiles p on p.id = f.user_id
  where auth.uid() is not null and not f.hidden and f.hall_id = p_hall
    and not public.is_blocked(f.user_id, auth.uid())
  order by f.created_at desc limit 300
$$;

create or replace function public.crew_fact_add_hall(p_hall uuid, p_field text, p_value text)
returns text language plpgsql security definer set search_path = public as $$
declare ex bigint; h record;
begin
  if auth.uid() is null then return 'login'; end if;
  select * into h from public.halls where id = p_hall;
  if not found then return 'no_hall'; end if;
  if public.crew_was_there_hall(p_hall) is null then return 'not_there'; end if;
  p_value := btrim(coalesce(p_value, ''));
  if not public.crew_field_ok(p_field, p_value) then return 'invalid'; end if;
  if (select count(*) from public.crew_facts where user_id = auth.uid() and created_at > now() - interval '1 day') >= 60 then return 'limit'; end if;
  -- gleiche Person, gleiches Feld, gleiche Halle → alte Angabe ersetzen (außer bei Tipps)
  if p_field <> 'tip' then
    select id into ex from public.crew_facts where user_id = auth.uid() and field = p_field and not hidden and hall_id = p_hall
      order by created_at desc limit 1;
    if ex is not null then
      if (select value from public.crew_facts where id = ex) = p_value then return 'same'; end if;
      delete from public.crew_facts where id = ex;
    end if;
  end if;
  insert into public.crew_facts (user_id, name, city, lat, lng, field, value, hall_id)
  values (auth.uid(), left(h.name, 160), left(h.city, 80), h.lat, h.lng, p_field, p_value, p_hall);
  return 'ok';
end $$;

-- Bewerten: bei Notizen mit Halle zählt nur diese Halle
create or replace function public.crew_fact_vote(p_id bigint, p_vote smallint) returns text
language plpgsql security definer set search_path = public as $$
declare f record; okc int; noc int;
begin
  if auth.uid() is null then return 'login'; end if;
  select * into f from public.crew_facts where id = p_id;
  if not found or f.hidden then return 'gone'; end if;
  if f.user_id = auth.uid() then return 'own'; end if;
  if f.hall_id is not null then
    if public.crew_was_there_hall(f.hall_id) is null then return 'not_there'; end if;
  elsif public.crew_was_there(f.lat, f.lng) is null then return 'not_there'; end if;
  if p_vote = 0 then delete from public.crew_votes where fact_id = p_id and user_id = auth.uid();
  else insert into public.crew_votes (fact_id, user_id, vote) values (p_id, auth.uid(), p_vote)
       on conflict (fact_id, user_id) do update set vote = excluded.vote, created_at = now(); end if;
  select count(*) filter (where vote = 1), count(*) filter (where vote = -1) into okc, noc from public.crew_votes where fact_id = p_id;
  -- deutlich „stimmt nicht“ → automatisch gelöscht, keine Prüfung durch den Admin
  if noc >= 3 and noc >= okc * 2 then delete from public.crew_facts where id = p_id; return 'deleted'; end if;
  return 'ok';
end $$;

revoke all on function public.crew_was_there_hall(uuid), public.crew_facts_hall(uuid), public.crew_fact_add_hall(uuid, text, text) from anon, public;
grant execute on function public.crew_was_there_hall(uuid), public.crew_facts_hall(uuid), public.crew_fact_add_hall(uuid, text, text) to authenticated;
