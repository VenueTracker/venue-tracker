-- Venue Tracker: Freunde von Freunden sehen (nur wenn man mit der Person befreundet ist)
create or replace function public.friends_of(uid uuid)
returns table (id uuid, username text, avatar_url text, my_status text)
language sql security definer set search_path = public stable as $$
  with allowed as (
    select 1 where auth.uid() is not null and (uid = auth.uid() or exists (
      select 1 from public.friendships f where f.status = 'accepted'
        and least(f.requester, f.addressee) = least(uid, auth.uid())
        and greatest(f.requester, f.addressee) = greatest(uid, auth.uid())))
  ), theirs as (
    select case when f.requester = uid then f.addressee else f.requester end as fid
    from public.friendships f
    where f.status = 'accepted' and uid in (f.requester, f.addressee)
  )
  select p.id, p.username, p.avatar_url,
         coalesce((select case when m.status = 'accepted' then 'friend'
                               when m.requester = auth.uid() then 'sent' else 'received' end
                   from public.friendships m
                   where least(m.requester, m.addressee) = least(p.id, auth.uid())
                     and greatest(m.requester, m.addressee) = greatest(p.id, auth.uid())), 'none')
  from theirs t join public.profiles p on p.id = t.fid
  where exists (select 1 from allowed) and p.id <> auth.uid()
  order by p.username;
$$;
revoke all on function public.friends_of(uuid) from anon, public;
grant execute on function public.friends_of(uuid) to authenticated;
