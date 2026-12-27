-- Additive V4 state only. Existing city residents, designs, sessions and wallet data remain untouched.
create table if not exists public.city_journey_state (
  room_key text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  body jsonb not null default '{"seals":[],"scores":{},"points":0,"event":-1,"stars":0}'::jsonb,
  race jsonb,
  version bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (room_key,user_id)
);
create table if not exists public.city_field_state (
  room_key text primary key,
  body jsonb not null,
  version bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.city_journey_state enable row level security;
alter table public.city_field_state enable row level security;
revoke all on public.city_journey_state, public.city_field_state from anon, authenticated;
grant all on public.city_journey_state, public.city_field_state to service_role;
