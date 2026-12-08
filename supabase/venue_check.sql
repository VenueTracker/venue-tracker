-- Venue Tracker: Admin bittet einen Nutzer, eine Venue zu überprüfen (Benachrichtigung + Pop-up)
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('tagged','friend_request','friend_accepted','feedback','achievement','achievement_like','venue_check'));

create or replace function public.admin_venue_check(p_ids text[], p_msg text)
returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; v record;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then
    raise exception 'Nur für den Admin';
  end if;
  for v in select id::text as id, user_id, data from public.venues where id::text = any(p_ids) loop
    insert into public.notifications (user_id, actor, type, data)
    values (v.user_id, auth.uid(), 'venue_check', jsonb_build_object(
      'venue_id', v.id, 'venue_name', v.data->>'name', 'city', v.data->>'city',
      'address', v.data->>'address', 'msg', left(coalesce(p_msg, ''), 600)));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.admin_venue_check(text[], text) from anon, public;
grant execute on function public.admin_venue_check(text[], text) to authenticated;
