create or replace function public.ema_on_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  insert into public.ema_profiles(user_id, email, phone)
  values(new.id, new.email, nullif(new.raw_user_meta_data->>'phone_number',''))
  on conflict(user_id) do update
    set email=excluded.email,
        phone=coalesce(excluded.phone, public.ema_profiles.phone),
        updated_at=now();
  insert into public.ema_wallets(user_id) values(new.id) on conflict(user_id) do nothing;
  return new;
end;
$function$;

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
  v_result jsonb;
  v_duplicate boolean;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select u.email, coalesce(u.is_anonymous, false)
    into v_email, v_is_anonymous
  from auth.users u
  where u.id = v_user_id;

  if v_email is null or btrim(v_email) = '' or v_is_anonymous then
    return jsonb_build_object('ok', false, 'granted', false, 'reason', 'EMAIL_ACCOUNT_REQUIRED');
  end if;

  v_result := public.ema_credit_grant(
    v_user_id,
    5000,
    'login_gift',
    'login-gift-v1:' || v_user_id::text,
    '۵۰۰۰ کردیت هدیه ورود به EMA',
    jsonb_build_object('grant_version', '1', 'email', v_email)
  );
  v_duplicate := coalesce((v_result->>'duplicate')::boolean, false);

  return v_result || jsonb_build_object(
    'ok', true,
    'granted', not v_duplicate,
    'gift_credits', 5000
  );
end;
$function$;

revoke all on function public.ema_claim_login_gift() from public;
grant execute on function public.ema_claim_login_gift() to authenticated;
