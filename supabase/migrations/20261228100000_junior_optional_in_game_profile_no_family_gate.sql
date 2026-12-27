-- EMA Junior: account creation is email/password only.
-- Player identity details are collected in the city game, not during signup.
-- Family consent is not a prerequisite for account activation or city access.

alter table public.profiles
  alter column handle drop not null,
  alter column display_name drop not null,
  alter column birth_year drop not null,
  alter column account_status set default 'active';

update public.profiles
set account_status = 'active', updated_at = now()
where account_status = 'pending_guardian';

alter table public.profiles
  drop constraint if exists profiles_account_status_check;
alter table public.profiles
  add constraint profiles_account_status_check
  check (account_status = any (array['active','restricted','suspended','deleted']::text[]));

create or replace function app_private.is_active_junior(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = 'pg_catalog', 'public'
as $function$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_user_id
      and p.account_status = 'active'
      and (auth.uid() = p_user_id or (auth.jwt() ->> 'role') = 'service_role')
  );
$function$;

create or replace function app_private.bootstrap_junior_profile(
  p_handle text,
  p_display_name text,
  p_birth_year smallint,
  p_city_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_handle text;
  v_display_name text;
begin
  if v_uid is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  v_handle := lower(nullif(btrim(p_handle), ''));
  if v_handle is null then
    v_handle := 'junior_' || substr(replace(v_uid::text, '-', ''), 1, 12);
  end if;
  if v_handle !~ '^[a-z0-9_]{3,24}$' then
    raise exception 'invalid_handle' using errcode = '22023';
  end if;

  v_display_name := nullif(btrim(p_display_name), '');
  if v_display_name is not null and char_length(v_display_name) > 32 then
    raise exception 'invalid_display_name' using errcode = '22023';
  end if;

  if p_city_code is not null and char_length(p_city_code) > 32 then
    raise exception 'invalid_city_code' using errcode = '22023';
  end if;

  -- Age is deliberately not collected or stored during account creation.
  insert into public.profiles (id, handle, display_name, birth_year, city_code, account_status)
  values (v_uid, v_handle, v_display_name, null, nullif(btrim(p_city_code), ''), 'active')
  on conflict (id) do update
    set account_status = 'active',
        handle = coalesce(public.profiles.handle, excluded.handle),
        display_name = coalesce(public.profiles.display_name, excluded.display_name),
        updated_at = now();

  select * into v_profile from public.profiles where id = v_uid;
  if not found then raise exception 'profile_bootstrap_failed'; end if;

  insert into public.safety_preferences (user_id) values (v_uid) on conflict (user_id) do nothing;
  insert into public.reward_wallets (user_id) values (v_uid) on conflict (user_id) do nothing;

  return jsonb_build_object(
    'profile_id', v_profile.id,
    'handle', v_profile.handle,
    'display_name', v_profile.display_name,
    'account_status', v_profile.account_status,
    'guardian_approval_required', false,
    'age_collection_required', false
  );
end;
$function$;
