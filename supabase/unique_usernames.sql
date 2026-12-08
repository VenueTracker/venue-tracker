-- Venue Tracker: Benutzernamen eindeutig machen
-- 1) Prüfen: gibt es Namen doppelt (Groß-/Kleinschreibung egal)?
--    select lower(username), array_agg(username) from public.profiles group by 1 having count(*) > 1;

alter table public.profiles add column if not exists must_rename boolean not null default false;

-- 2) Doppelte: der zuerst registrierte behält den Namen, alle anderen bekommen vorübergehend
--    einen Namen mit Nummer (z. B. „Max_2“) und werden beim nächsten Login gebeten, sich umzubenennen.
with d as (
  select id, username,
         row_number() over (partition by lower(username) order by created_at nulls last, id) as rn
  from public.profiles
)
update public.profiles p
set username = left(d.username, 17) || '_' || d.rn,
    must_rename = true
from d
where d.id = p.id and d.rn > 1;

-- 3) Ab jetzt technisch ausgeschlossen (existiert meist schon)
create unique index if not exists profiles_username_lower on public.profiles (lower(username));

-- 4) Der Name im Login-Konto (user_metadata) wird von der App beim nächsten Start angeglichen.
--    Kontrolle: wer muss sich umbenennen?
select id, username from public.profiles where must_rename;
