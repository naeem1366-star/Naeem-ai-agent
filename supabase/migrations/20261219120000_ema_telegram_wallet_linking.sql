-- Securely link Telegram identities to existing EMA accounts and support the shared manual top-up flow.
alter table public.ema_telegram_bot_config
  add column if not exists admin_chat_id text;

create table if not exists public.ema_telegram_link_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ema_telegram_link_codes_user_idx
  on public.ema_telegram_link_codes(user_id, created_at desc);

create table if not exists public.ema_telegram_user_links (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  telegram_user_id text not null,
  telegram_chat_id text not null,
  telegram_username text not null default '',
  pending_order_id uuid references public.ema_payment_orders(id) on delete set null,
  linked_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_user_id, telegram_user_id),
  unique(owner_user_id, user_id)
);

alter table public.ema_telegram_link_codes enable row level security;
alter table public.ema_telegram_user_links enable row level security;
revoke all on public.ema_telegram_link_codes from anon, authenticated;
revoke all on public.ema_telegram_user_links from anon, authenticated;
grant all on public.ema_telegram_link_codes to service_role;
grant all on public.ema_telegram_user_links to service_role;
