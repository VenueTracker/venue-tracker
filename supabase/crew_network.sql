-- Venue Tracker: Kollegen finden & Einladungen zählen
-- 1) Wer hat wen eingeladen (nur für neue Konten, die über einen Einladungslink kommen)
alter table public.profiles add column if not exists invited_by uuid references auth.users(id) on delete set null;

create or replace function public.accept_invite(code text)
returns text language plpgsql security definer set search_path = public as $$
declare inv uuid; f record;
begin
  if auth.uid() is null then return 'login'; end if;
  select p.id into inv from public.profiles p where p.invite_code = code;
  if inv is null then return 'invalid'; end if;
  if inv = auth.uid() then return 'self'; end if;
  -- neues Konto (höchstens 14 Tage alt) → zählt als „eingeladen von“
  update public.profiles set invited_by = inv
    where id = auth.uid() and invited_by is null and created_at > now() - interval '14 days';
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

-- 2) Wie viele Kollegen habe ich eingeladen (die wirklich beigetreten sind)?
create or replace function public.my_invite_count()
returns int language sql security definer set search_path = public stable as $$
  select count(*)::int from public.profiles where invited_by = auth.uid();
$$;
revoke all on function public.my_invite_count() from anon, public;
grant execute on function public.my_invite_count() to authenticated;

-- 3) Vorschläge: gemeinsame Freunde, gleiches Gewerk, gleiche Firma.
--    Zurück kommen nur Name, Bild und der Grund (kein Gewerk, keine Firma im Klartext).
create or replace function public.crew_suggestions()
returns table (id uuid, username text, avatar_url text, mutual int, same_trade boolean, same_company boolean)
language sql security definer set search_path = public stable as $$
  with me as (select p.trades, lower(trim(p.company)) as company from public.profiles p where p.id = auth.uid()),
  mine as (select case when f.requester = auth.uid() then f.addressee else f.requester end as fid
           from public.friendships f where f.status = 'accepted' and auth.uid() in (f.requester, f.addressee)),
  known as (select case when f.requester = auth.uid() then f.addressee else f.requester end as uid
            from public.friendships f where auth.uid() in (f.requester, f.addressee)),
  fof as (select case when f.requester = m.fid then f.addressee else f.requester end as uid, count(*)::int as n
          from public.friendships f join mine m on m.fid in (f.requester, f.addressee)
          where f.status = 'accepted' group by 1)
  select p.id, p.username, p.avatar_url,
         coalesce(fof.n, 0),
         coalesce(p.trades && (select trades from me), false),
         coalesce((select company from me) <> '' and lower(trim(p.company)) = (select company from me), false)
  from public.profiles p
  left join fof on fof.uid = p.id
  where auth.uid() is not null and p.id <> auth.uid()
    and p.id not in (select uid from known)
    and (coalesce(fof.n, 0) > 0
         or coalesce(p.trades && (select trades from me), false)
         or ((select company from me) <> '' and lower(trim(p.company)) = (select company from me)))
  order by (coalesce(fof.n, 0) * 3
            + case when (select company from me) <> '' and lower(trim(p.company)) = (select company from me) then 4 else 0 end
            + case when p.trades && (select trades from me) then 2 else 0 end) desc, p.username
  limit 30;
$$;
revoke all on function public.crew_suggestions() from anon, public;
grant execute on function public.crew_suggestions() to authenticated;
