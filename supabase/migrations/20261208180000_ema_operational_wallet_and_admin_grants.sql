-- Separate EMA customer credit wallets from the operator's shared Gisoo operating balance.
begin;

create table if not exists public.ema_provider_wallets (
  provider text primary key,
  balance_toman bigint not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.ema_provider_wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  provider text not null references public.ema_provider_wallets(provider),
  entry_type text not null check (entry_type in ('topup','usage_debit','adjustment')),
  amount_toman bigint not null check (amount_toman <> 0),
  balance_after_toman bigint not null,
  reference text not null unique,
  description text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ema_provider_wallet_ledger_created_idx
  on public.ema_provider_wallet_ledger(provider, created_at desc);

insert into public.ema_provider_wallets(provider,balance_toman)
values ('gisoo',0) on conflict(provider) do nothing;

alter table public.ema_provider_wallets enable row level security;
alter table public.ema_provider_wallet_ledger enable row level security;
revoke all on public.ema_provider_wallets, public.ema_provider_wallet_ledger from anon, authenticated;
grant all on public.ema_provider_wallets, public.ema_provider_wallet_ledger to service_role;

create or replace function public.ema_admin_record_provider_topup(
  p_admin_id uuid,
  p_provider text,
  p_amount_toman bigint,
  p_reference text,
  p_description text default ''
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_provider text := lower(trim(coalesce(p_provider,'gisoo')));
  v_balance bigint;
  v_existing public.ema_provider_wallet_ledger%rowtype;
begin
  if not exists(select 1 from public.ema_admin_users where user_id=p_admin_id) then
    raise exception 'ADMIN_REQUIRED';
  end if;
  if v_provider <> 'gisoo' then raise exception 'UNSUPPORTED_PROVIDER'; end if;
  if p_amount_toman <= 0 or length(trim(coalesce(p_reference,''))) < 8 then
    raise exception 'INVALID_PROVIDER_TOPUP';
  end if;
  insert into public.ema_provider_wallets(provider) values(v_provider) on conflict(provider) do nothing;
  select * into v_existing from public.ema_provider_wallet_ledger where reference=trim(p_reference);
  if found then
    select balance_toman into v_balance from public.ema_provider_wallets where provider=v_provider;
    return jsonb_build_object('ok',true,'duplicate',true,'balance_toman',v_balance);
  end if;
  select balance_toman into v_balance from public.ema_provider_wallets where provider=v_provider for update;
  update public.ema_provider_wallets
    set balance_toman=balance_toman+p_amount_toman,updated_at=now()
    where provider=v_provider returning balance_toman into v_balance;
  insert into public.ema_provider_wallet_ledger(provider,entry_type,amount_toman,balance_after_toman,reference,description,metadata)
    values(v_provider,'topup',p_amount_toman,v_balance,trim(p_reference),left(coalesce(p_description,''),500),
      jsonb_build_object('admin_id',p_admin_id));
  insert into public.ema_audit_log(actor_user_id,action,target_user_id,details)
    values(p_admin_id,'provider_wallet_topup',null,jsonb_build_object('provider',v_provider,
      'amount_toman',p_amount_toman,'balance_after_toman',v_balance,'reference',trim(p_reference)));
  return jsonb_build_object('ok',true,'duplicate',false,'balance_toman',v_balance);
end;
$$;

create or replace function public.ema_admin_grant_user_credits(
  p_admin_id uuid,
  p_user_id uuid,
  p_amount_credits bigint,
  p_reference text,
  p_description text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_result jsonb;
begin
  if not exists(select 1 from public.ema_admin_users where user_id=p_admin_id) then
    raise exception 'ADMIN_REQUIRED';
  end if;
  if p_user_id is null or p_amount_credits <= 0 or length(trim(coalesce(p_reference,''))) < 8
     or length(trim(coalesce(p_description,''))) < 3 then
    raise exception 'INVALID_CREDIT_GRANT';
  end if;
  if not exists(select 1 from auth.users where id=p_user_id) then raise exception 'USER_NOT_FOUND'; end if;
  v_result := public.ema_credit_grant(
    p_user_id,p_amount_credits,'admin_adjustment',trim(p_reference),
    left(trim(p_description),500),
    jsonb_build_object('admin_id',p_admin_id,'grant_source','owner_console')
  );
  insert into public.ema_audit_log(actor_user_id,action,target_user_id,details)
    values(p_admin_id,'user_credits_granted',p_user_id,jsonb_build_object(
      'amount_credits',p_amount_credits,'reference',trim(p_reference),'description',left(trim(p_description),500)
    ));
  return v_result;
end;
$$;

-- Every actual Gisoo usage cost reduces the shared operating balance in toman.
-- A negative balance is allowed so the ledger exposes an underfunded provider account
-- rather than hiding or discarding provider usage.
create or replace function public.ema_track_gisoo_provider_cost()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_rate numeric;
  v_cost_toman bigint;
  v_balance bigint;
  v_reference text;
begin
  if lower(coalesce(new.provider,'')) not like '%gisoo%' then return new; end if;
  if new.usage_event_id is null then return new; end if;
  v_reference := 'gisoo-usage:' || new.usage_event_id::text;
  if exists(select 1 from public.ema_provider_wallet_ledger where reference=v_reference) then return new; end if;
  select usd_to_toman into v_rate from public.ema_billing_settings where singleton=true;
  v_cost_toman := round(greatest(0,coalesce(new.cost_usd,0)) * greatest(0,coalesce(v_rate,0)))::bigint;
  if v_cost_toman <= 0 then return new; end if;
  insert into public.ema_provider_wallets(provider) values('gisoo') on conflict(provider) do nothing;
  select balance_toman into v_balance from public.ema_provider_wallets where provider='gisoo' for update;
  if exists(select 1 from public.ema_provider_wallet_ledger where reference=v_reference) then return new; end if;
  update public.ema_provider_wallets
    set balance_toman=balance_toman-v_cost_toman,updated_at=now()
    where provider='gisoo' returning balance_toman into v_balance;
  insert into public.ema_provider_wallet_ledger(provider,entry_type,amount_toman,balance_after_toman,reference,description,metadata)
    values('gisoo','usage_debit',-v_cost_toman,v_balance,v_reference,'کسر هزینه مصرف واقعی گیسو',
      jsonb_build_object('usage_event_id',new.usage_event_id,'provider_cost_usd',new.cost_usd,'usd_to_toman',v_rate));
  return new;
end;
$$;

drop trigger if exists ema_track_gisoo_provider_cost_trigger on public.ema_provider_cost_ledger;
create trigger ema_track_gisoo_provider_cost_trigger
after insert on public.ema_provider_cost_ledger
for each row execute function public.ema_track_gisoo_provider_cost();

revoke all on function public.ema_admin_record_provider_topup(uuid,text,bigint,text,text) from public,anon,authenticated;
revoke all on function public.ema_admin_grant_user_credits(uuid,uuid,bigint,text,text) from public,anon,authenticated;
grant execute on function public.ema_admin_record_provider_topup(uuid,text,bigint,text,text) to service_role;
grant execute on function public.ema_admin_grant_user_credits(uuid,uuid,bigint,text,text) to service_role;

commit;
