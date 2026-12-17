-- Multi-tenant ownership and official Meta account mapping for EMA Communication Hub.
alter table public.ema_channel_webhook_events
  add column if not exists owner_user_id uuid references auth.users(id) on delete cascade;
alter table public.ema_channel_messages
  add column if not exists owner_user_id uuid references auth.users(id) on delete cascade;

alter table public.ema_channel_automation_settings
  drop constraint if exists ema_channel_automation_settings_pkey,
  drop constraint if exists ema_channel_automation_settings_id_check;
alter table public.ema_channel_automation_settings
  alter column id drop default;
alter table public.ema_channel_automation_settings
  alter column id type uuid using gen_random_uuid();
alter table public.ema_channel_automation_settings
  alter column id set default gen_random_uuid();
alter table public.ema_channel_automation_settings
  add constraint ema_channel_automation_settings_pkey primary key (id);
create unique index if not exists ema_channel_automation_settings_owner_uidx
  on public.ema_channel_automation_settings(owner_user_id);

create table if not exists public.ema_channel_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('whatsapp','instagram')),
  external_account_id text not null,
  display_name text not null default '',
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider,external_account_id),
  unique(owner_user_id,provider)
);
alter table public.ema_channel_accounts enable row level security;
revoke all on public.ema_channel_accounts from anon, authenticated;
grant all on public.ema_channel_accounts to service_role;
create index if not exists ema_channel_messages_owner_idx
  on public.ema_channel_messages(owner_user_id,received_at desc);
create index if not exists ema_channel_events_owner_idx
  on public.ema_channel_webhook_events(owner_user_id,received_at desc);
