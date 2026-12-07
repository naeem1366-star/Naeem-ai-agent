create table if not exists public.ema_conversations (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  title text not null default 'گفت‌وگوی تازه',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  messages jsonb not null default '[]'::jsonb,
  constraint ema_conversations_pk primary key (user_id, id),
  constraint ema_conversations_title_length check (char_length(btrim(title)) between 1 and 180),
  constraint ema_conversations_messages_array check (jsonb_typeof(messages) = 'array' and jsonb_array_length(messages) <= 500)
);
create index if not exists ema_conversations_user_updated_idx on public.ema_conversations (user_id, updated_at desc);
alter table public.ema_conversations enable row level security;
grant select on public.ema_conversations to authenticated;
revoke insert, update, delete on public.ema_conversations from anon, authenticated;
drop policy if exists "Users read own EMA conversations" on public.ema_conversations;
create policy "Users read own EMA conversations" on public.ema_conversations
  for select to authenticated
  using ((select auth.uid()) = user_id);
