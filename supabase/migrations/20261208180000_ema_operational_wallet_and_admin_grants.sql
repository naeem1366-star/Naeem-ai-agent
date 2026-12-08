-- Owner-only, audited manual allocation of EMA credits to an individual customer.
-- The operator's real Gisoo balance remains sourced from Gisoo's read-only /me API;
-- it is never mixed with an EMA customer's wallet.
begin;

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

revoke all on function public.ema_admin_grant_user_credits(uuid,uuid,bigint,text,text) from public,anon,authenticated;
grant execute on function public.ema_admin_grant_user_credits(uuid,uuid,bigint,text,text) to service_role;

commit;
