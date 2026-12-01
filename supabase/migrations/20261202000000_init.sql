-- Orbit: profielen (@usernames), adresboek en push-tokens.
-- RLS staat AAN zonder policies: alleen de Edge Functions (service role) kunnen lezen/schrijven.

create extension if not exists citext;

create table if not exists public.profiles (
  privy_user_id text primary key,
  address       text not null unique,
  username      citext unique check (username ~ '^[a-z0-9_]{3,20}$'),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.contacts (
  id         uuid primary key default gen_random_uuid(),
  owner_id   text not null references public.profiles (privy_user_id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  address    text not null,
  created_at timestamptz not null default now(),
  unique (owner_id, address)
);

create table if not exists public.push_tokens (
  token         text primary key,
  privy_user_id text not null,
  address       text not null,
  updated_at    timestamptz not null default now()
);
create index if not exists push_tokens_address_idx on public.push_tokens (address);

alter table public.profiles    enable row level security;
alter table public.contacts    enable row level security;
alter table public.push_tokens enable row level security;
