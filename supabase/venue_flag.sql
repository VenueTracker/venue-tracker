-- Venue Tracker: verdächtige Venues zur Prüfung vormerken (mit Grund)
alter table public.venues add column if not exists review_note text;

-- Admin legt Venues (zurück) in „Zu prüfen“ – bis zur Freigabe sehen andere sie nicht
create or replace function public.admin_venue_flag(p_ids text[], p_note text)
returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then
    raise exception 'Nur für den Admin';
  end if;
  update public.venues set approved = false, rejected = false, review_note = left(p_note, 300)
  where id::text = any(p_ids);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.admin_venue_flag(text[], text) from anon, public;
grant execute on function public.admin_venue_flag(text[], text) to authenticated;

-- Freigeben/Ablehnen löscht den Grund
create or replace function public.admin_venue_review(p_ids text[], p_ok boolean)
returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then
    raise exception 'Nur für den Admin';
  end if;
  update public.venues set approved = p_ok, rejected = not p_ok, review_note = null where id::text = any(p_ids);
  get diagnostics n = row_count;
  return n;
end $$;

-- Admin-Liste zusätzlich mit Grund
drop function if exists public.admin_venue_list(text);
create function public.admin_venue_list(q text default '')
returns table (id text, user_id uuid, username text, name text, city text, country text, address text,
               lat float8, lng float8, gigs int, approved boolean, rejected boolean, review_note text)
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
         case when jsonb_typeof(v.data->'gigs') = 'array' then jsonb_array_length(v.data->'gigs') else 0 end,
         v.approved, v.rejected, v.review_note
  from public.venues v
  left join public.profiles p on p.id = v.user_id
  where coalesce(q, '') = ''
     or (v.data->>'name') ilike '%' || q || '%'
     or (v.data->>'city') ilike '%' || q || '%';
end $$;
revoke all on function public.admin_venue_list(text) from anon, public;
grant execute on function public.admin_venue_list(text) to authenticated;

-- Bearbeiten durch den Admin = geprüft (Grund wird gelöscht)
create or replace function public.venues_admin_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() = '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid and tg_op = 'UPDATE'
     and new.data is distinct from old.data and new.approved is not distinct from old.approved then
    new.approved := true; new.rejected := false; new.review_note := null;
  end if;
  return new;
end $$;
