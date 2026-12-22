begin;

create table public.hf_ankauf_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.hf_ankauf_admins enable row level security;
revoke all on public.hf_ankauf_admins from public, anon, authenticated;
grant select on public.hf_ankauf_admins to authenticated;
create policy "Check own membership" on public.hf_ankauf_admins
  for select to authenticated using (user_id = (select auth.uid()));

create table public.hf_ankauf_leads (
  id uuid primary key,
  created_at timestamptz not null default now(),
  make text not null check (length(btrim(make)) between 1 and 80),
  model text not null check (length(btrim(model)) between 1 and 80),
  year integer not null check (year between 1990 and extract(year from current_date)),
  mileage integer not null check (mileage between 0 and 3000000),
  capacity numeric(5,2) check (capacity between 1 and 500),
  soh numeric(5,2) check (soh between 0 and 100),
  ownership text not null check (ownership in ('Eigentum','Mietbatterie','Unbekannt')),
  condition text not null check (condition in ('Sehr gut','Gut','Gebrauchsspuren','Beschädigt','Nicht fahrbereit')),
  accident text not null check (accident in ('Unfallfrei','Vorschaden repariert','Unfallschaden vorhanden','Unbekannt')),
  price integer check (price between 1 and 5000000),
  message text not null check (length(message) <= 1500),
  name text not null check (length(btrim(name)) between 1 and 80),
  zip text not null check (zip ~ '^[0-9]{5}$'),
  email text not null check (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  phone text not null check (length(phone) <= 35 and phone ~ '^[+0-9 ()./-]*$'),
  privacy boolean not null check (privacy),
  status text not null default 'Neu' check (status in ('Neu','Kontaktiert','Angebot erstellt','Gekauft','Abgesagt')),
  notes text not null default '' check (length(notes) <= 5000),
  revision integer not null default 1 check (revision > 0),
  search_text text generated always as (make || ' ' || model || ' ' || name || ' ' || email || ' ' || phone || ' ' || zip) stored
);
create index hf_ankauf_chronological on public.hf_ankauf_leads (created_at desc, id);
alter table public.hf_ankauf_leads enable row level security;
revoke all on public.hf_ankauf_leads from public, anon, authenticated;

-- Public submissions may supply only seller fields. No read or update access.
grant insert (id, make, model, year, mileage, capacity, soh, ownership, condition,
  accident, price, message, name, zip, email, phone, privacy) on public.hf_ankauf_leads to anon;
create policy "Submit vehicle" on public.hf_ankauf_leads
  for insert to anon with check (privacy and status = 'Neu' and notes = '' and revision = 1);

grant select on public.hf_ankauf_leads to authenticated;
grant update (status, notes, revision) on public.hf_ankauf_leads to authenticated;
create policy "Admins can view leads" on public.hf_ankauf_leads
  for select to authenticated using (exists (select 1 from public.hf_ankauf_admins));
create policy "Admins can manage leads" on public.hf_ankauf_leads
  for update to authenticated using (exists (select 1 from public.hf_ankauf_admins))
  with check (exists (select 1 from public.hf_ankauf_admins));

commit;
