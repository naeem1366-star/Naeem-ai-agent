create table if not exists public.agent_debate_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  prompt text not null check (char_length(btrim(prompt)) between 1 and 8000),
  model_a text not null,
  model_b text not null,
  rounds integer not null default 2 check (rounds between 1 and 4),
  status text not null default 'queued' check (status in ('queued','running','completed','failed','cancelled')),
  moderator_summary jsonb,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists agent_debate_sessions_user_created_idx
  on public.agent_debate_sessions(user_id, created_at desc);

create table if not exists public.agent_debate_turns (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.agent_debate_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  round_no integer not null check (round_no between 0 and 4),
  speaker_key text not null check (speaker_key in ('model_a','model_b','moderator')),
  model_id text not null,
  provider text not null default 'Experiential Labs',
  turn_type text not null check (turn_type in ('opening','critique','response','summary')),
  content text not null check (char_length(btrim(content)) between 1 and 20000),
  created_at timestamptz not null default now()
);
create index if not exists agent_debate_turns_session_created_idx
  on public.agent_debate_turns(session_id, created_at asc);

alter table public.agent_debate_sessions enable row level security;
alter table public.agent_debate_turns enable row level security;

drop policy if exists "Users read own agent debate sessions" on public.agent_debate_sessions;
create policy "Users read own agent debate sessions"
  on public.agent_debate_sessions for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users read own agent debate turns" on public.agent_debate_turns;
create policy "Users read own agent debate turns"
  on public.agent_debate_turns for select to authenticated
  using ((select auth.uid()) = user_id);
