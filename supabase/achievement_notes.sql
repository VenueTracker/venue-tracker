-- Venue Tracker: Errungenschaften als Benachrichtigung (nur an sich selbst)
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('tagged','friend_request','friend_accepted','feedback','achievement'));
drop policy if exists "eigene errungenschaft" on public.notifications;
create policy "eigene errungenschaft" on public.notifications for insert
  with check (type = 'achievement' and user_id = auth.uid() and actor = auth.uid());
