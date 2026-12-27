create or replace function public.city_life_job_finish(
  p_room text,
  p_user uuid,
  p_request_ref text,
  p_job_key text,
  p_amount integer,
  p_state jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_pocket integer;
  v_vault integer;
  v_exists boolean;
begin
  if p_room is null or p_room <> 'main'
     or p_request_ref is null or length(p_request_ref) < 20 or length(p_request_ref) > 160
     or p_job_key is null or p_job_key not in ('post','garden','clinic','school','lab','cafe','art','garage','fire')
     or p_amount is null or p_amount < 1 or p_amount > 40
     or jsonb_typeof(p_state) <> 'object' then
    raise exception 'invalid_job_payout';
  end if;

  select pocket, vault into v_pocket, v_vault
  from public.city_life_users
  where room_key = p_room and user_id = p_user
  for update;

  if not found then
    raise exception 'city_life_user_missing';
  end if;

  select exists(
    select 1 from public.city_life_ledger
    where room_key = p_room and user_id = p_user and request_ref = p_request_ref
  ) into v_exists;

  if v_exists then
    return jsonb_build_object('duplicate', true, 'pocket', v_pocket, 'vault', v_vault);
  end if;

  if v_pocket + p_amount > 10000000 then
    raise exception 'city_life_wallet_limit';
  end if;

  update public.city_life_users
  set pocket = pocket + p_amount,
      state = p_state,
      version = version + 1,
      updated_at = now()
  where room_key = p_room and user_id = p_user
  returning pocket, vault into v_pocket, v_vault;

  insert into public.city_life_ledger(
    room_key, user_id, request_ref, kind, amount, saved,
    pocket_balance, vault_balance, source
  ) values (
    p_room, p_user, p_request_ref, 'work', p_amount, 0,
    v_pocket, v_vault, 'job'
  );

  insert into public.city_life_job_progress(
    room_key, user_id, job_key, completed_count, last_completed_at, best_score, updated_at
  ) values (
    p_room, p_user, p_job_key, 1, now(), p_amount, now()
  )
  on conflict (room_key, user_id, job_key) do update
  set completed_count = public.city_life_job_progress.completed_count + 1,
      last_completed_at = now(),
      best_score = greatest(public.city_life_job_progress.best_score, excluded.best_score),
      updated_at = now();

  return jsonb_build_object('duplicate', false, 'pocket', v_pocket, 'vault', v_vault);
end;
$$;

revoke all on function public.city_life_job_finish(text, uuid, text, text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.city_life_job_finish(text, uuid, text, text, integer, jsonb) to service_role;
