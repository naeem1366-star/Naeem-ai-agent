create table if not exists public.ema_social_settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default true,
  maintenance_message text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.ema_social_settings(singleton, enabled, maintenance_message)
values (true, true, '')
on conflict (singleton) do nothing;

create table if not exists public.ema_social_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 100),
  headline text not null default '' check (char_length(headline) <= 160),
  bio text not null default '' check (char_length(bio) <= 2400),
  city text not null default '' check (char_length(city) <= 120),
  interests text[] not null default '{}' check (cardinality(interests) <= 40),
  skills text[] not null default '{}' check (cardinality(skills) <= 40),
  goals text[] not null default '{}' check (cardinality(goals) <= 30),
  experience_summary text not null default '' check (char_length(experience_summary) <= 2400),
  collaboration_modes text[] not null default '{}' check (cardinality(collaboration_modes) <= 20),
  availability text not null default 'not_set' check (availability in ('not_set','open','learning','busy')),
  visibility text not null default 'private' check (visibility in ('private','public','connections')),
  discoverable boolean not null default false,
  ai_matching_consent boolean not null default false,
  profile_processing_consent boolean not null default false,
  semantic_matching_consent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not discoverable or (ai_matching_consent and profile_processing_consent and semantic_matching_consent and visibility <> 'private'))
);
create table if not exists public.ema_social_connection_requests (
  id uuid primary key default gen_random_uuid(),
  requester_user_id uuid not null references auth.users(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  message text not null default '' check (char_length(message) <= 1000),
  status text not null default 'pending' check (status in ('pending','accepted','rejected','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_user_id <> recipient_user_id)
);
create index if not exists ema_social_profiles_discovery_idx on public.ema_social_profiles(discoverable, visibility, updated_at desc);
create index if not exists ema_social_requests_recipient_idx on public.ema_social_connection_requests(recipient_user_id, status, created_at desc);
create index if not exists ema_social_requests_requester_idx on public.ema_social_connection_requests(requester_user_id, status, created_at desc);
alter table public.ema_social_settings enable row level security;
alter table public.ema_social_profiles enable row level security;
alter table public.ema_social_connection_requests enable row level security;
revoke all on public.ema_social_settings, public.ema_social_profiles, public.ema_social_connection_requests from anon, authenticated;
grant all on public.ema_social_settings, public.ema_social_profiles, public.ema_social_connection_requests to service_role;

do $$ begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ema_social_profiles_discoverable_public'
      and conrelid = 'public.ema_social_profiles'::regclass
  ) then
    alter table public.ema_social_profiles
      add constraint ema_social_profiles_discoverable_public
      check (not discoverable or visibility = 'public');
  end if;
end $$;
