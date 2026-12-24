begin;

-- Server-owned, one-time quotes for agent paid fallbacks.
-- The client can read a quote through agent-core only; it cannot create,
-- alter, approve, or execute a quote directly.
create table if not exists public.agent_paid_quotes (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.agent_tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  quote_token_hash text not null unique,
  quote_payload jsonb not null,
  estimated_credits bigint not null check (estimated_credits > 0),
  currency text not null default 'EMA_CREDITS',
  status text not null default 'pending'
    check (status in ('pending','approved','consumed','expired','cancelled')),
  expires_at timestamptz not null,
  approved_at timestamptz,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint agent_paid_quotes_payload_object check (jsonb_typeof(quote_payload) = 'object')
);

create index if not exists agent_paid_quotes_task_user_idx
  on public.agent_paid_quotes(task_id,user_id,created_at desc);
create index if not exists agent_paid_quotes_pending_expiry_idx
  on public.agent_paid_quotes(expires_at)
  where status='pending';

alter table public.agent_paid_quotes enable row level security;
revoke all on public.agent_paid_quotes from public, anon, authenticated;
grant select,insert,update,delete on public.agent_paid_quotes to service_role;

commit;
