-- Venue Tracker: Feedback als erledigt melden – der Nutzer bekommt eine Benachrichtigung in der App
alter table public.feedback add column if not exists status text not null default 'open';
alter table public.feedback add column if not exists reply text;
alter table public.feedback add column if not exists resolved_at timestamptz;

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('tagged','friend_request','friend_accepted','feedback'));

create or replace function public.resolve_feedback(fid bigint, msg text)
returns void language plpgsql security definer set search_path = public as $$
declare f public.feedback;
begin
  if auth.uid() is distinct from '5186785d-03ec-49e9-abd7-cce104db65a8'::uuid then
    raise exception 'nur für Admin';
  end if;
  select * into f from public.feedback where id = fid;
  if not found then raise exception 'Feedback nicht gefunden'; end if;
  update public.feedback set status = 'done', reply = nullif(trim(msg), ''), resolved_at = now() where id = fid;
  insert into public.notifications (user_id, actor, type, data)
  values (f.user_id, auth.uid(), 'feedback',
          jsonb_build_object('reply', left(coalesce(trim(msg), ''), 1000), 'feedback', left(f.message, 200)));
end $$;
revoke all on function public.resolve_feedback(bigint, text) from anon, public;
grant execute on function public.resolve_feedback(bigint, text) to authenticated;
