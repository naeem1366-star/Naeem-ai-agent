create table if not exists public.ema_media_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_job_id text not null,
  feature text not null default 'professional_video',
  model text not null,
  reservation_id text,
  estimated_cost_usd numeric(18, 8) not null default 0 check (estimated_cost_usd >= 0),
  size text not null default 'auto',
  seconds integer not null default 4 check (seconds between 1 and 60),
  reserve_toman bigint not null default 0 check (reserve_toman >= 0),
  status text not null default 'queued',
  settled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ema_media_jobs_user_provider_job_unique unique (user_id, provider_job_id)
);

create index if not exists ema_media_jobs_user_created_idx
  on public.ema_media_jobs (user_id, created_at desc);

create index if not exists ema_media_jobs_provider_job_idx
  on public.ema_media_jobs (provider_job_id);

alter table public.ema_media_jobs enable row level security;

revoke all on table public.ema_media_jobs from anon, authenticated;
grant all on table public.ema_media_jobs to service_role;
