begin;
create table if not exists public.agent_paid_quote_uses (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.agent_paid_quotes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_key text not null,
  created_at timestamptz not null default now(),
  constraint agent_paid_quote_uses_once unique (quote_id, agent_key)
);
alter table public.agent_paid_quote_uses enable row level security;
revoke all on public.agent_paid_quote_uses from public, anon, authenticated;
grant select,insert,delete on public.agent_paid_quote_uses to service_role;
commit;
