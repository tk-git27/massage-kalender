-- Massage-Kalender: einmal im Supabase SQL Editor ausführen.
-- Vorher unten DEINE-EMAIL@example.com durch deine Login-E-Mail ersetzen.

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.admins (
  email text primary key
);

-- Ein Eintrag pro geöffnetem Türchen. Die Minuten werden beim Öffnen festgeschrieben,
-- spätere Änderungen an den Einstellungen ändern also nichts an schon geöffneten Türchen.
create table if not exists public.openings (
  day date primary key,
  minutes int not null check (minutes >= 0 and minutes <= 600),
  opened_at timestamptz not null default now(),
  opened_by uuid default auth.uid()
);

create table if not exists public.redemptions (
  id bigint generated always as identity primary key,
  day date not null,
  minutes int not null check (minutes > 0 and minutes <= 600),
  note text check (char_length(note) <= 200),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where lower(email) = lower(auth.jwt() ->> 'email'));
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

alter table public.settings enable row level security;
alter table public.admins enable row level security;
alter table public.openings enable row level security;
alter table public.redemptions enable row level security;

-- Alle angemeldeten Personen (ihr beide) dürfen lesen.
create policy "lesen" on public.settings for select to authenticated using (true);
create policy "lesen" on public.openings for select to authenticated using (true);
create policy "lesen" on public.redemptions for select to authenticated using (true);

-- Nur Admins ändern die Einstellungen.
create policy "admin schreibt" on public.settings for insert to authenticated with check (public.is_admin());
create policy "admin ändert" on public.settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Türchen öffnen geht nur für heute oder frühere Tage (deutsche Zeit) und ab dem Startdatum.
-- Admins dürfen zum Testen (simuliertes Datum) auch zukünftige Türchen öffnen.
create policy "türchen öffnen" on public.openings for insert to authenticated with check (
  public.is_admin() or (
    day <= (now() at time zone 'Europe/Berlin')::date
    and day >= coalesce((select (data ->> 'start')::date from public.settings where id = 1), '2026-12-25')
  )
);
-- Ein Türchen wieder schließen darf nur ein Admin (z. B. versehentlich geöffnet).
create policy "türchen schließen" on public.openings for delete to authenticated using (public.is_admin());

-- Einlösungen dürft ihr beide erfassen und löschen.
create policy "einlösen" on public.redemptions for insert to authenticated with check (true);
create policy "einlösung löschen" on public.redemptions for delete to authenticated using (true);

insert into public.settings (id, data) values (1, '{
  "start": "2026-12-25",
  "seed": "elch-kuh-hund",
  "std": {"mode": "fix", "min": 10, "max": 10},
  "months": {}
}') on conflict (id) do nothing;

insert into public.admins (email) values ('DEINE-EMAIL@example.com') on conflict do nothing;
