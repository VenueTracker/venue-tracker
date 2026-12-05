-- Venue Tracker: Einladungslinks
alter table public.profiles add column if not exists invite_code text;
update public.profiles set invite_code = substr(md5(random()::text || clock_timestamp()::text || id::text), 1, 10) where invite_code is null;
alter table public.profiles alter column invite_code set default substr(md5(random()::text || clock_timestamp()::text), 1, 10);
create unique index if not exists profiles_invite_code on public.profiles (invite_code);

-- Wem gehört ein Einladungscode? (nur Benutzername, auch ohne Anmeldung – für die Einladungsseite)
create or replace function public.resolve_invite(code text)
returns table (id uuid, username text)
language sql security definer set search_path = public stable as $$
  select p.id, p.username from public.profiles p where p.invite_code = code limit 1;
$$;
grant execute on function public.resolve_invite(text) to anon, authenticated;

-- Einladung annehmen: macht euch direkt zu Freunden
create or replace function public.accept_invite(code text)
returns text language plpgsql security definer set search_path = public as $$
declare inv uuid; f record;
begin
  if auth.uid() is null then return 'login'; end if;
  select p.id into inv from public.profiles p where p.invite_code = code;
  if inv is null then return 'invalid'; end if;
  if inv = auth.uid() then return 'self'; end if;
  select * into f from public.friendships
    where least(requester, addressee) = least(inv, auth.uid()) and greatest(requester, addressee) = greatest(inv, auth.uid());
  if found then
    if f.status = 'accepted' then return 'already'; end if;
    update public.friendships set status = 'accepted' where id = f.id;
    return 'accepted';
  end if;
  insert into public.friendships (requester, addressee, status) values (inv, auth.uid(), 'accepted');
  return 'accepted';
end $$;
revoke all on function public.accept_invite(text) from anon, public;
grant execute on function public.accept_invite(text) to authenticated;

-- Benachrichtigung: über Einladung befreundet → Einladender bekommt „angenommen“
create or replace function public.notify_friendship()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'accepted' then
      insert into public.notifications (user_id, actor, type) values (new.requester, new.addressee, 'friend_accepted');
    else
      insert into public.notifications (user_id, actor, type) values (new.addressee, new.requester, 'friend_request');
    end if;
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status <> 'accepted' then
    insert into public.notifications (user_id, actor, type) values (new.requester, new.addressee, 'friend_accepted');
  end if;
  return new;
end $$;
