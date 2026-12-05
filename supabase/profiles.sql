-- Venue Tracker: Profile (Bild, Gewerk, Qualifikationen, Herkunft, Über mich)
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists trades text[] not null default '{}';
alter table public.profiles add column if not exists quals text[] not null default '{}';
alter table public.profiles add column if not exists hometown text not null default '';
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles drop constraint if exists profile_lengths;
alter table public.profiles add constraint profile_lengths check (
  char_length(hometown) <= 60 and char_length(bio) <= 400
  and coalesce(array_length(trades, 1), 0) <= 12 and coalesce(array_length(quals, 1), 0) <= 30);

-- Profil ansehen: eigenes oder von bestätigten Freunden (inkl. Statistik); sonst nur Name & Bild
create or replace function public.get_profile(uid uuid)
returns table (id uuid, username text, avatar_url text, trades text[], quals text[], hometown text, bio text,
               is_friend boolean, venues int, gigs int, countries int)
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
         case when ok then (select count(distinct v.data->>'country')::int from public.venues v where v.user_id = uid) end
  from public.profiles p where p.id = uid;
end $$;
revoke all on function public.get_profile(uuid) from anon, public;
grant execute on function public.get_profile(uuid) to authenticated;

-- Freundesliste jetzt mit Profilbild
drop function if exists public.my_friends();
create function public.my_friends()
returns table (friendship_id bigint, other_id uuid, username text, status text, incoming boolean, avatar_url text)
language sql security definer set search_path = public stable as $$
  select f.id,
         case when f.requester = auth.uid() then f.addressee else f.requester end,
         p.username, f.status, (f.addressee = auth.uid()), p.avatar_url
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee)
  order by f.status, p.username;
$$;
revoke all on function public.my_friends() from anon, public;
grant execute on function public.my_friends() to authenticated;

-- Speicher für Profilbilder (öffentlich lesbar, jeder schreibt nur in seinen eigenen Ordner)
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict (id) do nothing;
drop policy if exists "avatar lesen" on storage.objects;
drop policy if exists "avatar hochladen" on storage.objects;
drop policy if exists "avatar ersetzen" on storage.objects;
drop policy if exists "avatar loeschen" on storage.objects;
create policy "avatar lesen" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar ersetzen" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar loeschen" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
