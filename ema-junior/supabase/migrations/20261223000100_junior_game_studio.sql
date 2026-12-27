create table if not exists public.junior_game_projects (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null default 'بازی جدید',
 prompt text not null,
 genre text not null default 'adventure',
 dimension text not null default '2d',
 current_version integer not null default 1,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists junior_game_projects_user_updated_idx on public.junior_game_projects(user_id, updated_at desc);
create table if not exists public.junior_game_versions (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.junior_game_projects(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 version_no integer not null,
 prompt text not null,
 html text not null,
 summary text not null default '',
 created_at timestamptz not null default now(),
 unique(project_id, version_no)
);
create index if not exists junior_game_versions_project_idx on public.junior_game_versions(project_id, version_no desc);
create table if not exists public.junior_game_usage_events (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 action text not null check (action in ('generate','revise')),
 created_at timestamptz not null default now()
);
create index if not exists junior_game_usage_user_day_idx on public.junior_game_usage_events(user_id, action, created_at desc);
alter table public.junior_game_projects enable row level security;
alter table public.junior_game_versions enable row level security;
alter table public.junior_game_usage_events enable row level security;
drop policy if exists "game projects owner read" on public.junior_game_projects;
create policy "game projects owner read" on public.junior_game_projects for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "game versions owner read" on public.junior_game_versions;
create policy "game versions owner read" on public.junior_game_versions for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "game usage owner read" on public.junior_game_usage_events;
create policy "game usage owner read" on public.junior_game_usage_events for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.junior_game_projects from anon, authenticated;
revoke all on public.junior_game_versions from anon, authenticated;
revoke all on public.junior_game_usage_events from anon, authenticated;
grant select on public.junior_game_projects, public.junior_game_versions, public.junior_game_usage_events to authenticated;
grant all on public.junior_game_projects, public.junior_game_versions, public.junior_game_usage_events to service_role;
