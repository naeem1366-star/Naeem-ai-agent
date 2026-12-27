set search_path=ima_econ,pg_catalog;
create table snapshots(id uuid primary key default gen_random_uuid(),wallet uuid not null references wallets,city_version int not null,blueprint jsonb not null,op_id uuid unique not null references operations,created timestamptz not null default now(),unique(wallet,city_version));
revoke all on snapshots from public;
alter table snapshots enable row level security;
create policy server_only on snapshots to ima_econ_backend using(true) with check(true);
create trigger append_only before update or delete or truncate on snapshots for each statement execute function immutable();
grant select,insert on snapshots to ima_econ_backend;
reset search_path;
