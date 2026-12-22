-- Venue Tracker: Push-Mitteilungen aufs Handy
-- Teil 1 (diese Datei): Tabellen, Einstellungen, „Freund ist gerade in deiner Stadt“ und der Auslöser,
-- der bei jeder neuen Glocken-Nachricht den Dienst „push-send“ anstößt.
-- Teil 2: Edge Function „push-send“ (supabase/functions/push-send/index.ts) im Supabase-Dashboard anlegen.

create extension if not exists pg_net;

-- 1) Welche Handys Mitteilungen bekommen (ein Eintrag pro Gerät)
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "eigene Geräte" on public.push_subscriptions;
create policy "eigene Geräte" on public.push_subscriptions for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- 2) Einstellungen: an/aus und welche Arten
--    requests = Freundschaftsanfragen, tagged = Kollege hat dich eingetragen,
--    nearby = Freund ist gerade in deiner Stadt, other = alles andere
create table if not exists public.push_prefs (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  types text[] not null default '{requests,tagged,nearby,other}',
  lang text not null default 'de',
  updated_at timestamptz not null default now()
);
alter table public.push_prefs enable row level security;
drop policy if exists "eigene Einstellungen" on public.push_prefs;
create policy "eigene Einstellungen" on public.push_prefs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.push_prefs to authenticated;

-- 3) Schlüsselpaar für die Mitteilungen – erzeugt der Dienst beim ersten Aufruf selbst.
--    Keine Regeln = niemand aus der App kann es lesen, nur der Dienst.
create table if not exists public.push_vapid (
  id int primary key check (id = 1),
  public_key text not null,
  private_key text not null
);
alter table public.push_vapid enable row level security;
revoke all on public.push_vapid from anon, authenticated;

-- 4) jede Glocken-Nachricht wird höchstens einmal verschickt
alter table public.notifications add column if not exists pushed_at timestamptz;

-- 5) neuer Typ „nearby“ (alle vorhandenen Typen bleiben erlaubt)
do $$
declare t text;
begin
  select string_agg(quote_literal(x), ',') into t from (
    select unnest(array['tagged','friend_request','friend_accepted','feedback','achievement',
                        'achievement_like','venue_check','venue_rename','venue_rejected','nearby']) as x
    union
    select distinct type from public.notifications
  ) s;
  alter table public.notifications drop constraint if exists notifications_type_check;
  execute 'alter table public.notifications add constraint notifications_type_check check (type in (' || t || '))';
end $$;

-- 6) neue Glocken-Nachricht → Dienst anstoßen (nur wenn der Empfänger Mitteilungen eingeschaltet hat)
create or replace function public.notify_push()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.actor is distinct from new.user_id
     and exists (select 1 from public.push_prefs p where p.user_id = new.user_id and p.enabled)
     and exists (select 1 from public.push_subscriptions s where s.user_id = new.user_id) then
    perform net.http_post(
      url := 'https://zvgujhtglhljgeudgtqv.supabase.co/functions/v1/push-send',
      body := jsonb_build_object('id', new.id),
      headers := '{"Content-Type":"application/json"}'::jsonb);
  end if;
  return new;
exception when others then
  return new; -- eine Mitteilung darf nie das Speichern blockieren
end $$;
drop trigger if exists notifications_push on public.notifications;
create trigger notifications_push after insert on public.notifications
  for each row execute function public.notify_push();

-- 7) „Freund ist gerade in deiner Stadt“: trägt jemand einen Einsatz für heute/gestern ein,
--    bekommen Freunde eine Nachricht, deren Heimatstadt (Profil „Wo kommst du her?“) die Stadt ist
--    oder die selbst am selben Tag dort einen Einsatz haben. Höchstens einmal pro Freund, Stadt und Tag.
create or replace function public.venues_nearby()
returns trigger language plpgsql security definer set search_path = public as $$
declare g jsonb; d date; c text; fr uuid;
begin
  c := lower(trim(coalesce(new.data->>'city', '')));
  if c = '' or jsonb_typeof(new.data->'gigs') <> 'array' then return new; end if;
  for g in select * from jsonb_array_elements(new.data->'gigs') loop
    continue when coalesce(g->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$';
    d := (g->>'date')::date;
    continue when d not between current_date - 1 and current_date;
    -- nur neu hinzugekommene Einsätze
    continue when tg_op = 'UPDATE' and jsonb_typeof(old.data->'gigs') = 'array'
      and exists (select 1 from jsonb_array_elements(old.data->'gigs') o where o->>'id' = g->>'id');
    for fr in
      select case when f.requester = new.user_id then f.addressee else f.requester end
      from public.friendships f
      where f.status = 'accepted' and new.user_id in (f.requester, f.addressee)
    loop
      continue when not (
        exists (select 1 from public.profiles p where p.id = fr and lower(trim(coalesce(p.hometown, ''))) = c)
        or exists (select 1 from public.venues v
                   cross join lateral jsonb_array_elements(case when jsonb_typeof(v.data->'gigs') = 'array' then v.data->'gigs' else '[]'::jsonb end) x
                   where v.user_id = fr and lower(trim(coalesce(v.data->>'city', ''))) = c and x->>'date' = g->>'date'));
      continue when exists (select 1 from public.notifications n
        where n.user_id = fr and n.actor = new.user_id and n.type = 'nearby'
          and lower(n.data->>'city') = c and n.data->>'date' = g->>'date');
      insert into public.notifications (user_id, actor, type, data)
      values (fr, new.user_id, 'nearby', jsonb_build_object(
        'venue_name', new.data->>'name', 'city', new.data->>'city', 'country', new.data->>'country',
        'date', g->>'date', 'production', coalesce(g->>'production', '')));
    end loop;
  end loop;
  return new;
exception when others then
  return new; -- darf nie das Speichern blockieren
end $$;
drop trigger if exists venues_nearby on public.venues;
create trigger venues_nearby after insert or update on public.venues
  for each row execute function public.venues_nearby();

-- 8) Rechte für den Dienst „push-send“ (läuft mit dem internen Dienst-Zugang service_role)
grant select, insert on public.push_vapid to service_role;
grant select, update on public.notifications to service_role;
grant select, delete on public.push_subscriptions to service_role;
grant select on public.push_prefs to service_role;
grant select on public.profiles to service_role;
