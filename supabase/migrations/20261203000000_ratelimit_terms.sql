-- Rate limiting (vaste tijdvensters) + acceptatie van voorwaarden.

create table if not exists public.rate_limits (
  key          text        not null,
  window_start timestamptz not null,
  count        integer     not null default 0,
  primary key (key, window_start)
);
alter table public.rate_limits enable row level security;

-- Telt één hit en geeft true terug als het verzoek nog binnen de limiet valt. Atomair (één upsert).
create or replace function public.rate_limit_hit(p_key text, p_window_seconds integer, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count  integer;
begin
  insert into public.rate_limits (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set count = public.rate_limits.count + 1
  returning count into v_count;

  -- Af en toe oude vensters opruimen (±1 op 200 aanroepen).
  if random() < 0.005 then
    delete from public.rate_limits where window_start < now() - interval '1 hour';
  end if;

  return v_count <= p_max;
end;
$$;

revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;

alter table public.profiles add column if not exists terms_version   text;
alter table public.profiles add column if not exists terms_accepted_at timestamptz;
