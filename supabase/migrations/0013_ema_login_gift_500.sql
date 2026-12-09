begin;

alter table public.ema_credit_ledger
  drop constraint if exists ema_credit_ledger_entry_type_check;
alter table public.ema_credit_ledger
  add constraint ema_credit_ledger_entry_type_check
  check (entry_type = any (array[
    'signup_gift'::text,
    'login_gift'::text,
    'topup'::text,
    'subscription_credit'::text,
    'ai_reserve'::text,
    'ai_charge'::text,
    'ai_refund'::text,
    'admin_adjustment'::text
  ]));

create table if not exists public.ema_login_gift_claims (
  email text primary key,
  user_id uuid not null,
  created_at timestamptz not null default now()
);
revoke all on table public.ema_login_gift_claims from public, anon, authenticated;

create or replace function public.ema_claim_login_gift()
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $function$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_is_anonymous boolean := false;
  v_claim_key text;
  v_result jsonb;
  v_claimed integer := 0;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select u.email, coalesce(u.is_anonymous, false)
    into v_email, v_is_anonymous
  from auth.users u
  where u.id = v_user_id;

  -- Registered accounts are unique by normalized email. Guest accounts use their
  -- immutable Auth user ID; converting a guest to email later cannot grant twice.
  v_claim_key := case
    when v_email is not null and btrim(v_email) <> '' and not v_is_anonymous
      then lower(btrim(v_email))
    else 'anonymous:' || v_user_id::text
  end;

  if exists (
    select 1 from public.ema_credit_ledger
    where user_id = v_user_id and entry_type = 'login_gift'
  ) then
    return jsonb_build_object('ok', true, 'granted', false, 'duplicate', true, 'gift_credits', 500);
  end if;

  insert into public.ema_login_gift_claims(email, user_id)
  values(v_claim_key, v_user_id)
  on conflict(email) do nothing;
  get diagnostics v_claimed = row_count;

  if v_claimed = 0 then
    return jsonb_build_object('ok', true, 'granted', false, 'duplicate', true, 'gift_credits', 500);
  end if;

  v_result := public.ema_credit_grant(
    v_user_id,
    500,
    'login_gift',
    'login-gift-v2:' || v_claim_key,
    '۵۰۰ کردیت هدیه رایگان به کیف پول EMA اضافه شد.',
    jsonb_build_object('grant_version', '2', 'claim_key', v_claim_key)
  );

  return v_result || jsonb_build_object(
    'ok', true,
    'granted', true,
    'gift_credits', 500
  );
end;
$function$;

revoke all on function public.ema_claim_login_gift() from public;
grant execute on function public.ema_claim_login_gift() to authenticated;

commit;