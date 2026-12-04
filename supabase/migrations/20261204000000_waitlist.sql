-- E-mailadressen van de landingspagina. Alleen de Edge Function (service role) schrijft hier.

create table if not exists public.waitlist (
  email      citext primary key,
  created_at timestamptz not null default now()
);

alter table public.waitlist enable row level security;
