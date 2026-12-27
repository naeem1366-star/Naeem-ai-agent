-- IMA Junior | sandbox only. No payment processor, real currency or transferable assets.
-- Run as migration owner; grant ima_econ_backend ONLY to a dedicated server login.
create schema ima_econ;
revoke all on schema ima_econ from public;
do $$begin
 if not exists (select 1 from pg_roles where rolname='ima_econ_backend') then create role ima_econ_backend nologin noinherit; end if;
end$$;
set search_path=ima_econ,pg_catalog;
create table wallets(
 id uuid primary key default gen_random_uuid(), room text not null, subject text not null, plot integer not null check(plot>0), alias text not null,
 verified boolean not null default false, suspended boolean not null default false, opened timestamptz not null default now(), unique(room,subject),unique(room,plot));
create table conversion_rates(
 version serial primary key, ec_per_token integer not null check(ec_per_token between 1 and 1000000),
 cents_per_token integer not null check(cents_per_token between 1 and 10000),
 min_tokens int not null check(min_tokens>0),daily_cents int not null check(daily_cents>0),monthly_cents int not null check(monthly_cents>=daily_cents),
 fee_bp int not null check(fee_bp between 0 and 3000),legal_bp int not null check(legal_bp between 0 and 3000),
 creator_bp int not null check(creator_bp between 1 and 10000),cost_bp int not null check(cost_bp between 0 and 9999),check(creator_bp+cost_bp<=10000),
 reward_cap int not null check(reward_cap between 1 and 1000000), daily_cap int not null check(daily_cap>=reward_cap),
 countries text[] not null, methods text[] not null, enabled boolean not null, author text not null,reason text not null, created timestamptz not null default now());
insert into conversion_rates(ec_per_token,cents_per_token,min_tokens,daily_cents,monthly_cents,fee_bp,legal_bp,creator_bp,cost_bp,reward_cap,daily_cap,countries,methods,enabled,author,reason)
 values(1000,1,10,500,3000,0,0,7000,500,100000,300000,'{ZZ}','{sandbox}',false,'system','Inactive test defaults');
create table operations(
 id uuid primary key default gen_random_uuid(),actor text not null, request uuid not null, op text not null,fingerprint text not null,created timestamptz not null default now(),unique(actor,request));
create table receipts(op_id uuid primary key references operations, result jsonb not null);
create table admin_audit_logs(id uuid primary key default gen_random_uuid(), op_id uuid unique not null references operations, actor text not null,action text not null,reason text not null check(length(reason)>=3),detail jsonb not null,created timestamptz not null default now());
create table reward_pool(id uuid primary key default gen_random_uuid(),kind text not null check(kind in ('manual','commission','sponsor','special','subscription')), currency text not null check(currency='EUR_TEST'), cents int not null check(cents>0), external_ref text unique not null, note text not null, author text not null,recorded timestamptz not null default now(), op_id uuid unique not null references operations);
create table subscription_revenue_allocations(id uuid primary key references reward_pool, gross_cents int not null check(gross_cents>0), pool_bp int not null check(pool_bp between 1 and 10000),plan text not null,subscriber uuid references wallets);
create table pool_decisions(id uuid primary key references reward_pool,reviewer text not null,approved boolean not null,op_id uuid unique not null references operations, created timestamptz not null default now());
create table works(id uuid primary key default gen_random_uuid(), owner uuid not null references wallets, category text not null check(category in ('game','level','map','item','mission','decor','event','contest','host','creative')),
 style text not null, city_version int not null, fingerprint text not null unique, blueprint jsonb not null,price int not null check(price between 0 and 100000),status text not null default 'pending' check(status in ('pending','approved','rejected','blocked')),
 quality int check(quality between 1 and 5),originality int check(originality between 1 and 5), ownership boolean not null default false,safety boolean not null default false,reviewer text,created timestamptz not null default now(),
 check(status<>'approved' or (quality>=3 and originality>=3 and ownership and safety and reviewer is not null)));
create table reward_claims(id uuid primary key default gen_random_uuid(),work uuid unique not null references works, base_ec int not null check(base_ec>0),status text not null default 'pending' check(status in ('pending','approved','rejected')),reason text,created timestamptz not null default now());
create table marketplace_sales(id uuid primary key default gen_random_uuid(), buyer uuid not null references wallets, seller uuid not null references wallets,work uuid not null references works,price int not null, creator_ec int not null check(creator_ec>=0),cost_gc int not null check(cost_gc>=0), platform_gc int not null check(platform_gc>=0),version int not null references conversion_rates,op_id uuid not null unique references operations,created timestamptz not null default now(),unique(buyer,work),check(buyer<>seller and price=creator_ec+cost_gc+platform_gc));
create table work_use(buyer uuid not null, work uuid not null,source text not null check(source='installed'),verified boolean not null default false,created timestamptz not null default now(),primary key(buyer,work),foreign key(buyer,work) references marketplace_sales(buyer,work));
create table ratings(buyer uuid not null,work uuid not null,stars int not null check(stars between 1 and 5),feedback text not null check(feedback in ('fun','design','hard','improve')),primary key(buyer,work),foreign key(buyer,work) references work_use(buyer,work));
create table cases(id uuid primary key default gen_random_uuid(),account uuid not null references wallets,kind text not null,target uuid not null, state text not null default 'open' check(state in ('open','closed')),created timestamptz not null default now(), unique(account,kind,target));
create table guardian_checks(id uuid primary key default gen_random_uuid(),wallet uuid not null references wallets,region text not null,method text not null,adult_test_ref text not null check(adult_test_ref ~ '^SIM-[A-Z0-9_-]{4,32}$'),approved boolean not null,actor text not null,created timestamptz not null default now(),expiry timestamptz not null);
create table withdrawal_requests(id uuid primary key default gen_random_uuid(),wallet uuid not null references wallets, version int not null references conversion_rates,policy int not null references conversion_rates, guardian uuid not null references guardian_checks, tokens int not null check(tokens>0), gross int not null check(gross>0), fee int not null check(fee>=0),legal_fee int not null check(legal_fee>=0),net int not null check(net>0 and net+fee+legal_fee=gross), created timestamptz not null default now(), op_id uuid unique not null references operations);
create table withdrawal_events(seq bigserial primary key, id uuid unique not null default gen_random_uuid(), withdrawal uuid not null references withdrawal_requests,status text not null check(status in ('submitted','review','info','approved','payable','paid','rejected','blocked')),reason text not null, reference text unique, actor text not null,created timestamptz not null default now(),op_id uuid unique not null references operations,check((status='paid')=(reference is not null)));
create unique index one_payment on withdrawal_events(withdrawal) where status='paid';
create index event_flow on withdrawal_events(withdrawal,seq desc);
create table wallet_transactions(id uuid primary key default gen_random_uuid(), wallet uuid not null references wallets,op_id uuid not null references operations,kind text not null,version int not null references conversion_rates,gc int not null default 0,ec int not null default 0,ima int not null default 0,held int not null default 0,paid int not null default 0, source uuid not null,reason text not null,created timestamptz not null default now(),unique(kind,source,wallet),
 constraint kind_shape check(
 (kind in ('test_gc','purchase_gc') and gc>0 and ec=0 and ima=0 and held=0 and paid=0) or
 (kind in ('buy','unlock') and gc<0 and ec=0 and ima=0 and held=0 and paid=0) or
 (kind in ('reward','sale') and ec>0 and gc=0 and ima=0 and held=0 and paid=0) or
 (kind='convert' and gc=0 and ec<0 and ima>0 and held=0 and paid=0) or
 (kind='hold' and gc=0 and ec=0 and ima<0 and held=-ima and paid=0) or
 (kind='release' and gc=0 and ec=0 and ima>0 and held=-ima and paid=0) or
 (kind='settle' and gc=0 and ec=0 and ima=0 and held<0 and paid>0)));
create index wallet_events on wallet_transactions(wallet,version,created);
create table reward_ledger(id uuid primary key default gen_random_uuid(), claim uuid unique not null references reward_claims,wallet uuid not null references wallets,category text not null,ec int not null check(ec>0),metrics jsonb not null,version int not null references conversion_rates,op_id uuid unique not null references operations,created timestamptz not null default now());
create table gc_receipts(external_ref text primary key, wallet uuid not null references wallets,op_id uuid unique not null references operations);
create table perks(wallet uuid not null references wallets,sku text not null,op_id uuid unique not null references operations, primary key(wallet,sku));
create table event_budgets(id serial primary key,category text not null,base_ec int not null check(base_ec between 1 and 1000000),actor text not null,reason text not null,created timestamptz not null default now());
create table family_signals(wallet uuid primary key references wallets, family_hash text not null);
create index family_key on family_signals(family_hash);
create index works_owner on works(owner,created);
create index market_owner on marketplace_sales(seller,created);
create index withdrawals_by_user on withdrawal_requests(wallet,created);
reset search_path;
