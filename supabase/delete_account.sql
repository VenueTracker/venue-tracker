-- Venue Tracker: eigenes Konto komplett löschen (Pflicht für App Store / DSGVO „Recht auf Löschung“)
-- Löscht alle Einträge des angemeldeten Nutzers und danach das Konto selbst.
create or replace function public.delete_my_account()
returns text language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); t text;
begin
  if me is null then raise exception 'not logged in'; end if;
  -- Tabellen mit user_id (nur die, die es gibt)
  foreach t in array array['venues','places','achievement_events','achievement_likes','feedback'] loop
    if to_regclass('public.'||t) is not null
       and exists (select 1 from information_schema.columns where table_schema='public' and table_name=t and column_name='user_id') then
      execute format('delete from public.%I where user_id = $1', t) using me;
    end if;
  end loop;
  if to_regclass('public.notifications') is not null then delete from public.notifications where user_id = me or actor = me; end if;
  if to_regclass('public.friendships') is not null then delete from public.friendships where requester = me or addressee = me; end if;
  update public.profiles set invited_by = null where invited_by = me;
  delete from public.profiles where id = me;
  delete from auth.users where id = me;
  return 'deleted';
end $$;
revoke all on function public.delete_my_account() from anon, public;
grant execute on function public.delete_my_account() to authenticated;
