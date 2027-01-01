-- Venue Tracker, Schritt 8b: Notizen aus älteren App-Versionen (crew_fact_add ohne Halle)
-- bekommen automatisch die Halle der eigenen Venue des Autors mit gleichem Namen am selben Ort.
create or replace function public.crew_facts_hall_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.hall_id is null then
    select v.hall_id into new.hall_id from public.venues v
     where v.user_id = new.user_id and v.hall_id is not null and lower(v.data->>'name') = lower(new.name)
       and abs((v.data->>'lat')::float8 - new.lat) < 0.003 and abs((v.data->>'lng')::float8 - new.lng) < 0.005
     limit 1;
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists crew_facts_hall_fill on public.crew_facts;
create trigger crew_facts_hall_fill before insert on public.crew_facts for each row execute function public.crew_facts_hall_fill();
