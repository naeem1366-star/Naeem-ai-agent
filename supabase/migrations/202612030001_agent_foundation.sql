-- EMA Agent Foundation: user-scoped durable task records.
-- Apply through Supabase migrations after reviewing the target project.

create extension if not exists pgcrypto;

create table if not exists public.agent_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 180),
  goal text not null check (char_length(goal) between 1 and 8000),
  status text not null default 'queued'
    check (status in ('queued','planning','ready','running','waiting_approval','succeeded','failed','cancelled')),
  autonomy_mode text not null default 'autonomous'
    check (autonomy_mode in ('autonomous','supervised')),
  scope text not null default 'all',
  plan jsonb not null default '[]'::jsonb check (jsonb_typeof(plan) = 'array'),
  result jsonb,
  error_code text,
  error_message text,
  idempotency_key text,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  max_attempts integer not null default 3 check (max_attempts between 1 and 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  unique (user_id, idempotency_key)
);

create index if not exists agent_tasks_user_created_idx
  on public.agent_tasks (user_id, created_at desc);
create index if not exists agent_tasks_status_created_idx
  on public.agent_tasks (status, created_at)
  where status in ('queued','planning','ready','running','waiting_approval');

create table if not exists public.agent_steps (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.agent_tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  step_order integer not null check (step_order >= 0),
  agent_key text not null,
  action_key text not null,
  title text not null check (char_length(title) between 1 and 180),
  input jsonb not null default '{}'::jsonb,
  output jsonb,
  status text not null default 'pending'
    check (status in ('pending','running','waiting_approval','succeeded','failed','skipped','cancelled')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  error_code text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  unique (task_id, step_order)
);

create index if not exists agent_steps_task_order_idx
  on public.agent_steps (task_id, step_order);

create table if not exists public.agent_events (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.agent_tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists agent_events_task_created_idx
  on public.agent_events (task_id, created_at);

create table if not exists public.agent_approvals (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.agent_tasks(id) on delete cascade,
  step_id uuid references public.agent_steps(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  action_summary text not null,
  risk_class text not null check (risk_class in ('external','financial','destructive','privacy','security','public')),
  status text not null default 'pending' check (status in ('pending','approved','rejected','expired')),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists agent_approvals_user_pending_idx
  on public.agent_approvals (user_id, created_at desc)
  where status = 'pending';

alter table public.agent_tasks enable row level security;
alter table public.agent_steps enable row level security;
alter table public.agent_events enable row level security;
alter table public.agent_approvals enable row level security;

drop policy if exists "Users read own agent tasks" on public.agent_tasks;
create policy "Users read own agent tasks" on public.agent_tasks
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users create own agent tasks" on public.agent_tasks;
create policy "Users create own queued agent tasks" on public.agent_tasks
  for insert to authenticated
  with check (auth.uid() = user_id and status = 'queued' and attempt_count = 0);
-- Task state transitions are server-owned. Clients must not mark tasks complete,
-- alter plans, or bypass the executor by updating task rows directly.
drop policy if exists "Users update own agent tasks" on public.agent_tasks;

drop policy if exists "Users read own agent steps" on public.agent_steps;
create policy "Users read own agent steps" on public.agent_steps
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users read own agent events" on public.agent_events;
create policy "Users read own agent events" on public.agent_events
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users read own agent approvals" on public.agent_approvals;
create policy "Users read own agent approvals" on public.agent_approvals
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users decide own agent approvals" on public.agent_approvals;
create policy "Users decide own agent approvals" on public.agent_approvals
  for update to authenticated using (auth.uid() = user_id and status = 'pending')
  with check (auth.uid() = user_id and status in ('approved','rejected'));

-- Keep updated_at server-maintained for task mutations.
create or replace function public.agent_set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists agent_tasks_set_updated_at on public.agent_tasks;
create trigger agent_tasks_set_updated_at
before update on public.agent_tasks
for each row execute function public.agent_set_updated_at();
