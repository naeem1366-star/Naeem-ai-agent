set search_path=ima_econ,pg_catalog;
create view lots as select t.wallet,t.version,r.ec_per_token,r.cents_per_token,
 sum(ec)::bigint as ec,sum(ima)::bigint as ima,sum(held)::bigint as held,
 (ceil(sum(ec)::numeric/r.ec_per_token)+sum(ima)+sum(held))::bigint*r.cents_per_token as committed
 from wallet_transactions t join conversion_rates r on r.version=t.version group by t.wallet,t.version,r.version;
create view balances as select w.id,w.plot,w.alias,w.room,w.suspended,w.verified,
 coalesce(sum(gc),0)::bigint gc,coalesce(sum(ec),0)::bigint ec,coalesce(sum(ima),0)::bigint ima,coalesce(sum(held),0)::bigint held,
 coalesce(sum(paid),0)::bigint paid,coalesce(sum(ec) filter(where ec>0),0)::bigint earned
 from wallets w left join wallet_transactions t on w.id=t.wallet group by w.id;
create view pool_state as with s as (select
 coalesce((select sum(p.cents) from reward_pool p join pool_decisions d using(id) where d.approved),0)::bigint funded,
 coalesce((select sum(committed) from lots),0)::bigint committed,
 coalesce((select sum(-held*r.cents_per_token) from wallet_transactions t join conversion_rates r on t.version=r.version where kind='settle'),0)::bigint spent,
 coalesce((select sum(paid) from wallet_transactions),0)::bigint paid,
 coalesce((select sum(held*cents_per_token) from lots),0)::bigint held)
 select *,funded-spent-committed as available,funded-spent as remaining from s;
create view withdrawal_queue as select w.*,e.status,e.reason,e.actor,e.reference,e.created updated,e.seq from withdrawal_requests w join lateral(select * from withdrawal_events where withdrawal=w.id order by seq desc limit 1)e on true;
create view creator_earnings as select wallet,version,kind,source,ec,created from wallet_transactions where kind in ('sale','reward');
create view metrics as select w.id,(count(u.buyer) filter(where u.verified and not b.suspended))::int players,
 coalesce(round(avg(r.stars) filter(where u.verified and not b.suspended),2),0) rating,
 (count(r.stars) filter(where u.verified and not b.suspended))::int votes from works w left join work_use u on w.id=u.work left join wallets b on b.id=u.buyer left join ratings r on (r.work=u.work and r.buyer=u.buyer) group by w.id;
create function immutable() returns trigger language plpgsql set search_path='' as $$begin raise exception 'immutable record' using errcode='42501'; end$$;
do $$declare rel text;begin
 foreach rel in array array['conversion_rates','operations','receipts','admin_audit_logs','reward_pool','subscription_revenue_allocations','pool_decisions','marketplace_sales','ratings','guardian_checks','withdrawal_requests','withdrawal_events','wallet_transactions','reward_ledger','gc_receipts','perks','event_budgets','family_signals'] loop
 execute format('create trigger append_only before update or delete or truncate on ima_econ.%I for each statement execute function ima_econ.immutable()',rel);end loop;end$$;
-- The Node server takes this same transaction lock BEFORE reading mutable financial state.
create function guard_post() returns trigger language plpgsql set search_path=ima_econ,pg_catalog as $$
declare r conversion_rates%rowtype;
begin
 perform pg_advisory_xact_lock(4923127,11);
 select * into strict r from conversion_rates where version=new.version;
 if new.kind='convert' and new.ima::bigint*r.ec_per_token<>-new.ec then raise exception 'rate mismatch'; end if;
 if (select gc<0 from balances where id=new.wallet) or exists(select 1 from lots where wallet=new.wallet and version=new.version and least(ec,ima,held)<0) then raise exception 'insufficient balance' using errcode='P0001'; end if;
 if (select available<0 from pool_state) then raise exception 'pool shortfall' using errcode='P0001'; end if;
 return new;
end$$;
create trigger guard_balance after insert on wallet_transactions for each row execute function guard_post();
create function guard_withdrawal() returns trigger language plpgsql set search_path=ima_econ,pg_catalog as $$
declare prior text;
begin
 select status into prior from withdrawal_events where withdrawal=new.withdrawal order by seq desc limit 1;
 if (case when prior is null then new.status='submitted'
 when prior='submitted' then new.status in ('review','blocked','rejected')
 when prior='review' then new.status in ('info','approved','blocked','rejected')
 when prior in ('info','blocked') then new.status in ('review','rejected')
 when prior='approved' then new.status in ('payable','blocked','rejected')
 when prior='payable' then new.status in ('paid','blocked','rejected') else false end) is not true then raise exception 'invalid transition';end if;
 return new;
end$$;
create trigger withdrawal_flow before insert on withdrawal_events for each row execute function guard_withdrawal();
create function pool_review() returns trigger language plpgsql set search_path=ima_econ,pg_catalog as $$
begin if exists(select 1 from reward_pool where id=new.id and author=new.reviewer) then raise exception 'separation of duties'; end if;return new;end$$;
create trigger two_reviewers before insert on pool_decisions for each row execute function pool_review();
-- Private schema not exposed via the Data API. Default-deny other roles, including anon/authenticated.
do $$declare rel text;role_name text;begin
 foreach role_name in array array['anon','authenticated','service_role','public'] loop
 if role_name='public' or exists(select 1 from pg_roles where rolname=role_name) then
 execute format('revoke all on schema ima_econ from %s',role_name);
 execute format('revoke all on all tables in schema ima_econ from %s',role_name);
 execute format('revoke all on all sequences in schema ima_econ from %s',role_name);
 execute format('revoke all on all functions in schema ima_econ from %s',role_name);
 end if;end loop;
 for rel in select tablename from pg_tables where schemaname='ima_econ' loop
 execute format('alter table ima_econ.%I enable row level security',rel);
 execute format('create policy server_only on ima_econ.%I to ima_econ_backend using(true) with check(true)',rel);end loop;end$$;
grant usage on schema ima_econ to ima_econ_backend;
grant select on all tables in schema ima_econ to ima_econ_backend;
grant insert on wallets,conversion_rates,operations,receipts,admin_audit_logs,reward_pool,subscription_revenue_allocations,pool_decisions,works,reward_claims,marketplace_sales,work_use,ratings,cases,guardian_checks,withdrawal_requests,withdrawal_events,wallet_transactions,reward_ledger,gc_receipts,perks,event_budgets,family_signals to ima_econ_backend;
grant update(alias,suspended) on wallets to ima_econ_backend;
grant update(status,quality,originality,ownership,safety,reviewer) on works to ima_econ_backend;
grant update(status,reason) on reward_claims to ima_econ_backend;
grant update(verified) on work_use to ima_econ_backend;
grant update(state) on cases to ima_econ_backend;
grant usage on all sequences in schema ima_econ to ima_econ_backend;
reset search_path;
