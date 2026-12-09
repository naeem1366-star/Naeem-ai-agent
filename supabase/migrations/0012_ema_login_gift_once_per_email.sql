-- Ensure the one-time 5,000-credit welcome grant is unique per normalized email address.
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
  v_result jsonb;
  v_claimed integer := 0;
begin
  if v_user_id is null then raise exception 'AUTH_REQUIRED'; end if;

  select u.email, coalesce(u.is_anonymous, false)
    into v_email, v_is_anonymous
  from auth.users u where u.id = v_user_id;

  if v_email is null or btrim(v_email) = '' or v_is_anonymous then
    return jsonb_build_object('ok', false, 'granted', false, 'reason', 'EMAIL_ACCOUNT_REQUIRED');
  end if;

  insert into public.ema_login_gift_claims(email, user_id)
  values(lower(btrim(v_email)), v_user_id)
  on conflict(email) do nothing;
  get diagnostics v_claimed = row_count;

  if v_claimed = 0 then
    return jsonb_build_object('ok', true, 'granted', false, 'duplicate', true, 'gift_credits', 5000);
  end if;

  v_result := public.ema_credit_grant(
    v_user_id, 5000, 'login_gift',
    'login-gift-v1:' || lower(btrim(v_email)),
    '۵۰۰۰ کردیت هدیه ورود به EMA',
    jsonb_build_object('grant_version', '1', 'email', lower(btrim(v_email)))
  );

  return v_result || jsonb_build_object('ok', true, 'granted', true, 'gift_credits', 5000);
end;
$function$;

revoke all on function public.ema_claim_login_gift() from public;
grant execute on function public.ema_claim_login_gift() to authenticated;
