-- Venue Tracker: Instagram-Name im Profil
alter table public.profiles add column if not exists instagram text not null default '';
alter table public.profiles drop constraint if exists instagram_format;
alter table public.profiles add constraint instagram_format check (instagram ~ '^[A-Za-z0-9._]{0,30}$');

drop function if exists public.get_profile(uuid);
create function public.get_profile(uid uuid)
returns table (id uuid, username text, avatar_url text, trades text[], quals text[], hometown text, bio text,
               is_friend boolean, venues int, gigs int, countries int, current_tour text, instagram text)
language plpgsql security definer set search_path = public stable as $$
declare ok boolean;
begin
  if auth.uid() is null then return; end if;
  ok := uid = auth.uid() or exists (select 1 from public.friendships f where f.status = 'accepted'
          and least(f.requester, f.addressee) = least(uid, auth.uid()) and greatest(f.requester, f.addressee) = greatest(uid, auth.uid()));
  return query
  select p.id, p.username, p.avatar_url,
         case when ok then p.trades end, case when ok then p.quals end,
         case when ok then p.hometown end, case when ok then p.bio end,
         ok and uid <> auth.uid(),
         case when ok then (select count(*)::int from public.venues v where v.user_id = uid) end,
         case when ok then (select coalesce(sum(case when jsonb_typeof(v.data->'gigs') = 'array' then jsonb_array_length(v.data->'gigs') else 0 end), 0)::int
                            from public.venues v where v.user_id = uid) end,
         case when ok then (select count(distinct v.data->>'country')::int from public.venues v where v.user_id = uid) end,
         case when ok then p.current_tour end,
         case when ok then p.instagram end
  from public.profiles p where p.id = uid;
end $$;
revoke all on function public.get_profile(uuid) from anon, public;
grant execute on function public.get_profile(uuid) to authenticated;
