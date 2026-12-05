-- Venue Tracker: Feedback (Text + optional Screenshot)
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  username text not null default '',
  message text not null check (char_length(message) between 1 and 4000),
  screenshot_url text,
  info text not null default '',
  created_at timestamptz default now()
);
alter table public.feedback enable row level security;
drop policy if exists "feedback senden" on public.feedback;
drop policy if exists "feedback lesen admin" on public.feedback;
drop policy if exists "feedback loeschen admin" on public.feedback;
create policy "feedback senden" on public.feedback for insert to authenticated with check (user_id = auth.uid());
create policy "feedback lesen admin" on public.feedback for select to authenticated using (auth.uid() = '5186785d-03ec-49e9-abd7-cce104db65a8');
create policy "feedback loeschen admin" on public.feedback for delete to authenticated using (auth.uid() = '5186785d-03ec-49e9-abd7-cce104db65a8');
grant select, insert, delete on public.feedback to authenticated;

-- Screenshots: jeder lädt nur in seinen eigenen Ordner, Dateinamen sind zufällig
insert into storage.buckets (id, name, public) values ('feedback', 'feedback', true) on conflict (id) do nothing;
drop policy if exists "feedback bild hochladen" on storage.objects;
create policy "feedback bild hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'feedback' and (storage.foldername(name))[1] = auth.uid()::text);
