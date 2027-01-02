-- Venue Tracker: Push-Mitteilungen in der iPhone-App (Apple Push Notification service, APNs)
-- Ergänzt push.sql: Web-Push bleibt unverändert, dazu kommen iPhone-Geräte mit ihrem APNs-Gerätecode.
-- Voraussetzung zum Verschicken: im Supabase-Dashboard unter Edge Functions → Secrets
--   APNS_KEY_P8 (Inhalt der .p8-Datei), APNS_KEY_ID, APNS_TEAM_ID, APNS_BUNDLE_ID = de.venuetracker.app
-- Freischalten in der App: update public.app_flags set value = 'true' where key = 'apns';

-- 1) iPhone-Geräte (ein Eintrag pro Gerät; ein Gerät gehört immer dem zuletzt angemeldeten Konto)
create table if not exists public.push_apns (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  env text not null default 'production' check (env in ('production', 'sandbox')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_apns_user on public.push_apns (user_id);
alter table public.push_apns enable row level security;
drop policy if exists "eigene iPhones" on public.push_apns;
create policy "eigene iPhones" on public.push_apns for select using (auth.uid() = user_id);
grant select on public.push_apns to authenticated;
grant select, update, delete on public.push_apns to service_role;

-- 2) Gerät anmelden/abmelden (der Gerätecode wandert zum aktuell angemeldeten Konto)
create or replace function public.push_apns_register(p_token text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Bitte anmelden'; end if;
  if p_token is null or p_token !~ '^[0-9a-fA-F]{32,200}$' then raise exception 'ungültiger Gerätecode'; end if;
  insert into public.push_apns (token, user_id) values (lower(p_token), auth.uid())
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
end $$;
create or replace function public.push_apns_unregister(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_apns where token = lower(p_token) and user_id = auth.uid();
$$;
revoke all on function public.push_apns_register(text), public.push_apns_unregister(text) from anon, public;
grant execute on function public.push_apns_register(text), public.push_apns_unregister(text) to authenticated;

-- 3) Auslöser: Dienst auch anstoßen, wenn der Empfänger nur ein iPhone (und kein Web-Push) hat
create or replace function public.notify_push()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.actor is distinct from new.user_id
     and exists (select 1 from public.push_prefs p where p.user_id = new.user_id and p.enabled)
     and (exists (select 1 from public.push_subscriptions s where s.user_id = new.user_id)
          or exists (select 1 from public.push_apns a where a.user_id = new.user_id)) then
    perform net.http_post(
      url := 'https://zvgujhtglhljgeudgtqv.supabase.co/functions/v1/push-send',
      body := jsonb_build_object('id', new.id),
      headers := '{"Content-Type":"application/json"}'::jsonb);
  end if;
  return new;
exception when others then
  return new; -- eine Mitteilung darf nie das Speichern blockieren
end $$;

-- 4) Schalter: solange false, zeigt die iPhone-App „kommt mit dem nächsten Update“
insert into public.app_flags (key, value) values ('apns', 'false') on conflict (key) do nothing;
