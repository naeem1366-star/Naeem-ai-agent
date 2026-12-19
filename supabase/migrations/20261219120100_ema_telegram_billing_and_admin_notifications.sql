-- EMA Telegram account linking, receipt intake and cross-channel admin notifications.
alter table public.ema_telegram_bot_config
  add column if not exists admin_chat_id text;

alter table public.ema_channel_accounts
  drop constraint if exists ema_channel_accounts_provider_check;
alter table public.ema_channel_accounts
  add constraint ema_channel_accounts_provider_check
  check (provider in ('whatsapp','instagram','telegram'));

alter table public.ema_channel_messages
  drop constraint if exists ema_channel_messages_provider_check;
alter table public.ema_channel_messages
  add constraint ema_channel_messages_provider_check
  check (provider in ('whatsapp','instagram','telegram'));

alter table public.ema_channel_webhook_events
  drop constraint if exists ema_channel_webhook_events_provider_check;
alter table public.ema_channel_webhook_events
  add constraint ema_channel_webhook_events_provider_check
  check (provider in ('whatsapp','instagram','telegram'));

create table if not exists public.ema_telegram_link_codes (
  code_hash text primary key check (code_hash ~ '^[a-f0-9]{64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ema_telegram_link_codes_user_idx
  on public.ema_telegram_link_codes(user_id) where used_at is null;

alter table public.ema_telegram_user_links
  add column if not exists is_admin boolean not null default false;

create unique index if not exists ema_telegram_user_links_owner_chat_unique
  on public.ema_telegram_user_links(owner_user_id, telegram_chat_id);

create table if not exists public.ema_telegram_user_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  telegram_chat_id text not null unique,
  telegram_user_id text not null,
  telegram_username text not null default '',
  is_admin boolean not null default false,
  linked_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ema_telegram_user_links_owner_admin_idx
  on public.ema_telegram_user_links(owner_user_id, telegram_chat_id) where is_admin = true;
create index if not exists ema_telegram_user_links_chat_idx
  on public.ema_telegram_user_links(owner_user_id, telegram_chat_id);

alter table public.ema_telegram_link_codes enable row level security;
alter table public.ema_telegram_user_links enable row level security;
revoke all on public.ema_telegram_link_codes from anon, authenticated;
revoke all on public.ema_telegram_user_links from anon, authenticated;
