-- White & Gold Leads API - Supabase schema
-- Run this in Supabase SQL Editor (or as a migration).

create extension if not exists pgcrypto;

-- Lead status lifecycle:
-- new -> contacted, qualified, closed_lost
-- contacted -> qualified, closed_won, closed_lost
-- qualified -> contacted, closed_won, closed_lost
-- closed_won -> (terminal)
-- closed_lost -> contacted (reopen)
-- The API enforces transitions; the DB enforces valid status values.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  phone text not null check (phone ~ '^\+1[2-9][0-9]{2}[2-9][0-9]{6}$'),
  email text null check (email is null or email ~* '^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}$'),
  source text not null check (source in ('website', 'instagram', 'facebook', 'phone', 'referral')),
  budget numeric(12,2) null check (budget is null or budget >= 0),
  looking_for text null check (looking_for is null or char_length(looking_for) <= 500),
  status text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'closed_won', 'closed_lost')),
  notes text null check (notes is null or char_length(notes) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Duplicate detection: same person re-submitted is identified by normalized phone.
-- The API also checks before insert and returns 409, but this unique index makes
-- the rule race-safe.
create unique index if not exists leads_phone_unique_idx on public.leads (phone);

-- Listing filters and sort.
create index if not exists leads_status_created_at_idx on public.leads (status, created_at desc, id desc);
create index if not exists leads_source_created_at_idx on public.leads (source, created_at desc, id desc);
create index if not exists leads_created_at_idx on public.leads (created_at desc, id desc);

-- Keep updated_at current on direct SQL updates too.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists leads_set_updated_at on public.leads;
create trigger leads_set_updated_at
before update on public.leads
for each row
execute function public.set_updated_at();

-- Security: the API uses the Supabase service_role key on the server only.
-- Enable RLS and explicitly deny anon/authenticated. service_role bypasses RLS.
alter table public.leads enable row level security;

drop policy if exists "deny anon leads" on public.leads;
create policy "deny anon leads"
  on public.leads
  for all
  to anon
  using (false)
  with check (false);

drop policy if exists "deny authenticated leads" on public.leads;
create policy "deny authenticated leads"
  on public.leads
  for all
  to authenticated
  using (false)
  with check (false);

grant usage on schema public to service_role;
grant all on public.leads to service_role;
