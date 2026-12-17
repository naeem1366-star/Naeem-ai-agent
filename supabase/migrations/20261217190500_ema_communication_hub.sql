-- EMA Communication Hub: isolated channel inbox and webhook idempotency.
-- Provider access tokens are intentionally NOT stored in this schema or shipped to Android.
create table if not exists public.ema_channel_webhook_events (
  id bigserial primary key,
  provider text not null check (provider in ('whatsapp','instagram')),
  event_key text not null,
  account_ref text,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_error text,
  unique(provider,event_key)
);
create index if not exists ema_channel_webhook_events_pending_idx
  on public.ema_channel_webhook_events(received_at) where processed_at is null;
create table if not exists public.ema_channel_messages (
  id bigserial primary key,
  provider text not null check (provider in ('whatsapp','instagram')),
  external_message_id text not null,
  external_account_id text,
  external_conversation_id text,
  sender_id text,
  sender_name text,
  direction text not null check (direction in ('inbound','outbound')),
  message_type text not null default 'text',
  text_body text,
  media_payload jsonb not null default '{}'::jsonb,
  status text not null default 'received',
  received_at timestamptz not null default now(),
  sent_at timestamptz,
  unique(provider,external_message_id)
);
create index if not exists ema_channel_messages_conversation_idx
  on public.ema_channel_messages(provider,external_conversation_id,received_at desc);
create table if not exists public.ema_channel_automation_settings (
  id boolean primary key default true check (id),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  whatsapp_enabled boolean not null default false,
  instagram_enabled boolean not null default false,
  auto_reply_enabled boolean not null default false,
  auto_reply_mode text not null default 'review' check (auto_reply_mode in ('off','review','safe_auto')),
  business_name text not null default 'EMA',
  assistant_disclosure text not null default 'سلام، من ایما هستم؛ دستیار هوشمند این حساب.',
  business_context text not null default '',
  allowed_topics jsonb not null default '[]'::jsonb,
  escalation_topics jsonb not null default '["complaint","refund","payment","legal","personal_data"]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.ema_channel_webhook_events enable row level security;
alter table public.ema_channel_messages enable row level security;
alter table public.ema_channel_automation_settings enable row level security;
revoke all on public.ema_channel_webhook_events, public.ema_channel_messages, public.ema_channel_automation_settings from anon, authenticated;
grant usage on schema public to service_role;
grant all on public.ema_channel_webhook_events, public.ema_channel_messages, public.ema_channel_automation_settings to service_role;
