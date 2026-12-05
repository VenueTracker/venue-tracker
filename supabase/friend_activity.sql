-- Venue Tracker: „Freunde unterwegs“
-- Einsätze der Freunde aus den letzten Tagen (nur angenommene Freundschaften).
-- Sichtbar: Name, Venue, Stadt, Datum, Produktion, Tour/Einzeljob, ob man selbst „mit dabei“ markiert ist.
-- Notizen und alle anderen Einträge bleiben privat.
create or replace function public.friend_activity(days int default 10)
returns table (
  user_id uuid, username text,
  venue_id text, venue_name text, city text, country text, address text, lat float8, lng float8,
  gig_date date, production text, kind text, with_me boolean
)
language sql security definer set search_path = public stable as $$
  with fr as (
    select case when f.requester = auth.uid() then f.addressee else f.requester end as fid
    from public.friendships f
    where f.status = 'accepted' and auth.uid() in (f.requester, f.addressee)
  )
  select v.user_id, p.username,
         v.id, v.data->>'name', v.data->>'city', v.data->>'country', v.data->>'address',
         case when jsonb_typeof(v.data->'lat') = 'number' then (v.data->>'lat')::float8 end,
         case when jsonb_typeof(v.data->'lng') = 'number' then (v.data->>'lng')::float8 end,
         (g->>'date')::date, g->>'production', coalesce(g->>'kind', 'single'),
         coalesce(g->'with' @> jsonb_build_array(jsonb_build_object('id', auth.uid()::text)), false)
  from public.venues v
  join fr on fr.fid = v.user_id
  join public.profiles p on p.id = v.user_id
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(v.data->'gigs') = 'array' then v.data->'gigs' else '[]'::jsonb end) g
  where g->>'date' ~ '^\d{4}-\d{2}-\d{2}$'
    and (g->>'date')::date between current_date - least(greatest(days, 1), 60) and current_date
  order by 10 desc, p.username
  limit 300;
$$;
revoke all on function public.friend_activity(int) from anon, public;
grant execute on function public.friend_activity(int) to authenticated;
