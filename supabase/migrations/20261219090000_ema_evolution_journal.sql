-- EMA Evolution Engine: daily learning and improvement journal.
create table if not exists public.ema_evolution_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null default (now() at time zone 'utc')::date,
  entry_type text not null check (entry_type in ('discovery','learning','improvement','action','idea','warning','milestone')),
  title text not null check (char_length(title) between 1 and 180),
  summary text not null check (char_length(summary) between 1 and 1200),
  details text not null default '' check (char_length(details) <= 12000),
  sources jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  confidence numeric(4,3) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  verification_status text not null default 'unverified' check (verification_status in ('unverified','verified','rejected')),
  created_at timestamptz not null default now()
);
create index if not exists ema_evolution_user_date_idx
  on public.ema_evolution_entries(user_id, entry_date desc, created_at desc);
alter table public.ema_evolution_entries enable row level security;
drop policy if exists "Users read own EMA evolution entries" on public.ema_evolution_entries;
create policy "Users read own EMA evolution entries" on public.ema_evolution_entries
  for select to authenticated using (auth.uid() = user_id);
-- Writes are server-mediated by authenticated agent-core; never trust model/client claims as verified.

revoke all on public.ema_evolution_entries from anon;
grant select on public.ema_evolution_entries to authenticated;
grant all on public.ema_evolution_entries to service_role;
