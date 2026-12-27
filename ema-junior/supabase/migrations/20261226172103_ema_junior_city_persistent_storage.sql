create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists private.city_residents (
  room_key text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  resident_no integer not null check (resident_no between 1 and 2000),
  look jsonb not null,
  version integer not null default 0 check (version >= 0),
  cursor integer not null default 0 check (cursor >= 0),
  banned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (room_key, user_id),
  unique (room_key, resident_no)
);

create table if not exists private.city_designs (
  room_key text not null,
  user_id uuid not null,
  step integer not null check (step >= 0),
  body jsonb not null,
  created_at timestamptz not null default now(),
  primary key (room_key, user_id, step),
  foreign key (room_key, user_id)
    references private.city_residents(room_key, user_id) on delete cascade
);

create table if not exists private.city_reactions (
  room_key text not null,
  viewer_user_id uuid not null,
  target_resident_no integer not null,
  kind text not null check (kind in ('like', 'block')),
  created_at timestamptz not null default now(),
  primary key (room_key, viewer_user_id, target_resident_no, kind),
  foreign key (room_key, viewer_user_id)
    references private.city_residents(room_key, user_id) on delete cascade,
  foreign key (room_key, target_resident_no)
    references private.city_residents(room_key, resident_no) on delete cascade
);

create table if not exists private.city_flags (
  id uuid primary key default gen_random_uuid(),
  room_key text not null,
  author_user_id uuid not null,
  target_resident_no integer not null,
  reason smallint not null check (reason between 0 and 2),
  created_at timestamptz not null default now(),
  foreign key (room_key, author_user_id)
    references private.city_residents(room_key, user_id) on delete cascade,
  foreign key (room_key, target_resident_no)
    references private.city_residents(room_key, resident_no) on delete cascade
);

create table if not exists private.city_policy (
  room_key text primary key,
  locked boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists private.city_tickets (
  token_hash text primary key,
  room_key text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  can_build boolean not null default true,
  can_chat boolean not null default false,
  allow_ai boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists private.city_sessions (
  token_hash text primary key,
  room_key text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  resident_no integer not null,
  can_build boolean not null default true,
  can_chat boolean not null default false,
  allow_ai boolean not null default false,
  position jsonb not null default '{}'::jsonb,
  last_seen timestamptz not null default now(),
  expires_at timestamptz not null,
  draft jsonb,
  speech jsonb,
  created_at timestamptz not null default now(),
  foreign key (room_key, user_id)
    references private.city_residents(room_key, user_id) on delete cascade
);

create table if not exists private.city_rate_limits (
  bucket_key text primary key,
  hits integer not null check (hits >= 0),
  expires_at timestamptz not null
);

create index if not exists city_designs_user_step_idx
  on private.city_designs(room_key, user_id, step desc);
create index if not exists city_sessions_user_expiry_idx
  on private.city_sessions(room_key, user_id, expires_at desc);
create index if not exists city_sessions_expiry_idx
  on private.city_sessions(expires_at);
create index if not exists city_tickets_expiry_idx
  on private.city_tickets(expires_at);
create index if not exists city_flags_created_idx
  on private.city_flags(room_key, created_at desc);
create index if not exists city_rate_limits_expiry_idx
  on private.city_rate_limits(expires_at);

alter table private.city_residents enable row level security;
alter table private.city_designs enable row level security;
alter table private.city_reactions enable row level security;
alter table private.city_flags enable row level security;
alter table private.city_policy enable row level security;
alter table private.city_tickets enable row level security;
alter table private.city_sessions enable row level security;
alter table private.city_rate_limits enable row level security;

revoke all on all tables in schema private from public, anon, authenticated;
grant all on all tables in schema private to service_role;
alter default privileges in schema private revoke all on tables from public, anon, authenticated;
alter default privileges in schema private grant all on tables to service_role;
