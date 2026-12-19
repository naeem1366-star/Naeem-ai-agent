-- Complete Telegram linking metadata and the confirmed image-generation queue.
alter table public.ema_telegram_user_links
  add column if not exists is_admin boolean not null default false;

create table if not exists public.ema_telegram_pending_actions (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  telegram_chat_id text not null,
  action_type text not null check (action_type in ('image')),
  payload jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ema_telegram_pending_actions_lookup_idx
  on public.ema_telegram_pending_actions(owner_user_id, user_id, telegram_chat_id, action_type, created_at desc)
  where consumed_at is null;

alter table public.ema_telegram_pending_actions enable row level security;
revoke all on public.ema_telegram_pending_actions from anon, authenticated;
grant all on public.ema_telegram_pending_actions to service_role;
