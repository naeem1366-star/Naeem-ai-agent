create table if not exists public.ema_support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.ema_profiles(user_id) on delete cascade,
  subject text not null check (char_length(btrim(subject)) between 3 and 140),
  category text not null default 'general' check (category in ('general','account','billing','technical','bug','suggestion')),
  status text not null default 'open' check (status in ('open','in_progress','answered','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ema_support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.ema_support_tickets(id) on delete cascade,
  sender_user_id uuid not null,
  sender_role text not null check (sender_role in ('user','support')),
  body text not null check (char_length(btrim(body)) between 1 and 6000),
  created_at timestamptz not null default now()
);

create index if not exists ema_support_tickets_user_updated_idx
  on public.ema_support_tickets(user_id, updated_at desc);
create index if not exists ema_support_tickets_status_updated_idx
  on public.ema_support_tickets(status, updated_at desc);
create index if not exists ema_support_messages_ticket_created_idx
  on public.ema_support_messages(ticket_id, created_at asc);

alter table public.ema_support_tickets enable row level security;
alter table public.ema_support_messages enable row level security;

revoke all on public.ema_support_tickets from anon, authenticated;
revoke all on public.ema_support_messages from anon, authenticated;
grant select, insert, update, delete on public.ema_support_tickets to service_role;
grant select, insert, update, delete on public.ema_support_messages to service_role;
