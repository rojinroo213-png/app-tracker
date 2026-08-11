-- Life Dashboard — run this once in your Supabase project
-- (SQL Editor → New query → paste → Run).
--
-- One row per person, holding that person's whole dashboard as JSON. The app
-- merges record-by-record on the client, so the server only ever needs to store
-- and return the latest merged copy.

create table if not exists public.dashboards (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  device     text,
  updated_at timestamptz not null default now()
);

-- Row-level security is what makes the public anon key safe to ship in the app:
-- every statement below is scoped to the row belonging to the signed-in user, so
-- one account can never read or write another's data.
alter table public.dashboards enable row level security;

drop policy if exists "read own dashboard"   on public.dashboards;
drop policy if exists "insert own dashboard" on public.dashboards;
drop policy if exists "update own dashboard" on public.dashboards;
drop policy if exists "delete own dashboard" on public.dashboards;

create policy "read own dashboard"
  on public.dashboards for select
  using (auth.uid() = user_id);

create policy "insert own dashboard"
  on public.dashboards for insert
  with check (auth.uid() = user_id);

create policy "update own dashboard"
  on public.dashboards for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "delete own dashboard"
  on public.dashboards for delete
  using (auth.uid() = user_id);
