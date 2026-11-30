-- Flight entitlement: plánované (předpokládané) čerpání nároku po osobách.
-- Aplikováno jako migrace entitlement_plans_v1. Neobsahuje žádná data.
-- Slouží jen k výpočtu „skutečně volných“ letenek: zbývá − plánováno. Nečerpá nárok.
-- Přístup: jen přihlášení členové rodiny (je_clen()), anon nemá nic.

create table public.travel_entitlement_plans (
  id uuid primary key default gen_random_uuid(),
  person_id text not null references public.travel_people(id) on delete cascade,
  tickets integer not null check (tickets > 0),
  label text not null default '',
  created_at timestamptz not null default now()
);

alter table public.travel_entitlement_plans enable row level security;
revoke all on public.travel_entitlement_plans from public, anon;
grant select, insert, update, delete on public.travel_entitlement_plans to authenticated;
create policy travel_family on public.travel_entitlement_plans for all to authenticated
  using (public.je_clen()) with check (public.je_clen());
