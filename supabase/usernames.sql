-- Venue Tracker: Benutzernamen
-- Jeder Name darf nur einmal vergeben werden (Groß-/Kleinschreibung egal).

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  created_at timestamptz default now(),
  constraint username_format check (char_length(username) between 3 and 20
    and username ~ '^[A-Za-zÄÖÜäöüß0-9._-]+$')
);
create unique index if not exists profiles_username_lower on public.profiles (lower(username));

alter table public.profiles enable row level security;
drop policy if exists "eigenes Profil lesen" on public.profiles;
drop policy if exists "eigenes Profil anlegen" on public.profiles;
drop policy if exists "eigenes Profil ändern" on public.profiles;
create policy "eigenes Profil lesen"  on public.profiles for select using (auth.uid() = id);
create policy "eigenes Profil anlegen" on public.profiles for insert with check (auth.uid() = id);
create policy "eigenes Profil ändern" on public.profiles for update using (auth.uid() = id);
grant select, insert, update on public.profiles to authenticated;

-- Beim Registrieren das Profil automatisch mit dem gewählten Namen anlegen
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.raw_user_meta_data ? 'username' then
    insert into public.profiles (id, username) values (new.id, new.raw_user_meta_data->>'username');
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Vor dem Registrieren prüfen, ob der Name noch frei ist
create or replace function public.username_available(name text)
returns boolean language sql security definer set search_path = public stable as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(name));
$$;
grant execute on function public.username_available(text) to anon, authenticated;
