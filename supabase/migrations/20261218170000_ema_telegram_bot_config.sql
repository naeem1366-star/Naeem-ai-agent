-- Private per-owner Telegram bot webhook routing configuration.
create table if not exists public.ema_telegram_bot_config (
  owner_user_id uuid primary key references auth.users(id) on delete cascade,
  bot_id text not null unique,
  bot_username text not null default '',
  webhook_secret text not null unique,
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ema_telegram_bot_config enable row level security;
revoke all on public.ema_telegram_bot_config from anon, authenticated;
grant all on public.ema_telegram_bot_config to service_role;
