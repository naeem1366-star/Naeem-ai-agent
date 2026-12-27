-- EMA Junior City 4.1 additive PostgreSQL port.
-- Existing V4 city state, residents, designs, sessions, journey and field are untouched.
create table if not exists public.city_life_config (
 room_key text primary key, enabled boolean not null default false,
 stage smallint not null default 0 check(stage between 0 and 4),
 version bigint not null default 0, updated_at timestamptz not null default now()
);
insert into public.city_life_config(room_key,enabled,stage) values('main',false,0) on conflict(room_key) do nothing;
create table if not exists public.city_life_users (
 room_key text not null, user_id uuid not null, resident_no integer not null,
 state jsonb not null default '{"intro":0,"notify":true,"interest":0,"rank":2,"finish":0,"theme":0,"slots":[0,1,null,null,null,null],"bag":[0,0,0,0,0,0,1,1],"shop":1,"helper":false,"sales":0,"skills":{},"real":[0,0,0,0,0],"team":0,"help":0,"work":null,"trade":false,"showRoom":false}'::jsonb,
 pocket integer not null default 0 check(pocket between 0 and 10000000),
 vault integer not null default 0 check(vault between 0 and 10000000), bought integer not null default 0 check(bought>=0),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(room_key,user_id), unique(room_key,resident_no),
 foreign key(room_key,user_id) references public.city_residents(room_key,user_id) on delete cascade
);
create table if not exists public.city_life_ledger (
 id bigint generated always as identity primary key, room_key text not null, user_id uuid not null,
 request_ref text not null, kind text not null, peer_user_id uuid, amount integer not null, saved integer not null default 0,
 pocket_balance integer not null, vault_balance integer not null,
 source text not null default 'earned' check(source in ('earned','system')), created_at timestamptz not null default now(),
 unique(room_key,user_id,request_ref),
 foreign key(room_key,user_id) references public.city_life_users(room_key,user_id) on delete cascade,
 constraint city_life_ledger_peer_fk foreign key(room_key,peer_user_id)
 references public.city_life_users(room_key,user_id) on delete set null (peer_user_id)
);
create index if not exists city_life_ledger_statement on public.city_life_ledger(room_key,user_id,id desc);
create table if not exists public.city_life_requests (
 room_key text not null, actor text not null, request_key text not null, fingerprint text not null,
 request_ref text not null, created_at timestamptz not null default now(), primary key(room_key,actor,request_key)
);
create table if not exists public.city_life_reports (
 id bigint generated always as identity primary key, room_key text not null, user_id uuid not null,
 day integer not null, task integer not null, report integer not null,
 decision text not null default 'practice' check(decision in ('practice','pending','approved','rejected','cancelled')),
 reply integer, pay integer not null default 0 check(pay>=0), submitted_at timestamptz not null default now(), reviewed_at timestamptz,
 unique(room_key,user_id,day,task),
 foreign key(room_key,user_id) references public.city_life_users(room_key,user_id) on delete cascade
);
create table if not exists public.city_life_properties (
 room_key text not null, property_id integer not null check(property_id between 1 and 12),
 owner_user_id uuid, tenant_user_id uuid, lease_until timestamptz,
 rank smallint not null default 1 check(rank between 1 and 5), finish_at timestamptz,
 mode text not null default '' check(mode in ('','sale','rent','swap')), price integer not null default 0 check(price>=0),
 want integer not null default 0, revision bigint not null default 1, primary key(room_key,property_id),
 constraint city_life_properties_owner_fk foreign key(room_key,owner_user_id)
 references public.city_life_users(room_key,user_id) on delete set null (owner_user_id),
 constraint city_life_properties_tenant_fk foreign key(room_key,tenant_user_id)
 references public.city_life_users(room_key,user_id) on delete set null (tenant_user_id)
);
create table if not exists public.city_life_titles (
 id bigint generated always as identity primary key, room_key text not null, property_id integer not null,
 kind text not null, seller_user_id uuid, buyer_user_id uuid, amount integer not null default 0,
 request_ref text not null, created_at timestamptz not null default now()
);
create index if not exists city_life_titles_history on public.city_life_titles(room_key,property_id,id desc);
create table if not exists public.city_life_offers (
 room_key text not null, user_id uuid not null, sku smallint not null check(sku between 0 and 7),
 qty integer not null default 0 check(qty>=0), price integer not null check(price>=0), revision bigint not null default 1,
 primary key(room_key,user_id,sku),
 foreign key(room_key,user_id) references public.city_life_users(room_key,user_id) on delete cascade
);
create table if not exists public.city_life_gardens (
 room_key text not null, cycle integer not null, user_id uuid not null, team smallint not null check(team between 0 and 2),
 day integer not null, created_at timestamptz not null default now(), primary key(room_key,day,user_id),
 foreign key(room_key,user_id) references public.city_life_users(room_key,user_id) on delete cascade
);
create index if not exists city_life_gardens_season on public.city_life_gardens(room_key,cycle,team);
create table if not exists public.city_life_orders (
 room_key text not null, customer_user_id uuid not null, job_key text not null, fee integer not null check(fee between 1 and 20),
 revision bigint not null default 1, is_open boolean not null default true, updated_at timestamptz not null default now(),
 primary key(room_key,customer_user_id),
 foreign key(room_key,customer_user_id) references public.city_life_users(room_key,user_id) on delete cascade
);
create table if not exists public.city_life_job_progress (
 room_key text not null, user_id uuid not null, job_key text not null, completed_count integer not null default 0 check(completed_count>=0),
 last_completed_at timestamptz, best_score integer, updated_at timestamptz not null default now(),
 primary key(room_key,user_id,job_key),
 foreign key(room_key,user_id) references public.city_life_users(room_key,user_id) on delete cascade
);
alter table public.city_life_config enable row level security;
alter table public.city_life_users enable row level security;
alter table public.city_life_ledger enable row level security;
alter table public.city_life_requests enable row level security;
alter table public.city_life_reports enable row level security;
alter table public.city_life_properties enable row level security;
alter table public.city_life_titles enable row level security;
alter table public.city_life_offers enable row level security;
alter table public.city_life_gardens enable row level security;
alter table public.city_life_orders enable row level security;
alter table public.city_life_job_progress enable row level security;
revoke all on public.city_life_config,public.city_life_users,public.city_life_ledger,public.city_life_requests,public.city_life_reports,public.city_life_properties,public.city_life_titles,public.city_life_offers,public.city_life_gardens,public.city_life_orders,public.city_life_job_progress from anon,authenticated;
grant all on public.city_life_config,public.city_life_users,public.city_life_ledger,public.city_life_requests,public.city_life_reports,public.city_life_properties,public.city_life_titles,public.city_life_offers,public.city_life_gardens,public.city_life_orders,public.city_life_job_progress to service_role;
grant usage,select on all sequences in schema public to service_role;
