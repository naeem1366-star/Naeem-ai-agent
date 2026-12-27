create or replace function public.city_player_reset(
  p_room text,
  p_user uuid,
  p_look jsonb,
  p_design jsonb,
  p_journey jsonb,
  p_life_state jsonb,
  p_position jsonb
) returns boolean
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.city_residents
     set look = p_look,
         version = version + 1,
         cursor = 0,
         updated_at = now()
   where room_key = p_room and user_id = p_user;
  if not found then
    raise exception 'city_player_not_found';
  end if;

  delete from public.city_designs
   where room_key = p_room and user_id = p_user;
  insert into public.city_designs(room_key,user_id,step,body)
  values (p_room,p_user,0,p_design);

  insert into public.city_journey_state(room_key,user_id,body,race,version,updated_at)
  values (p_room,p_user,p_journey,null,1,now())
  on conflict (room_key,user_id) do update
    set body = excluded.body,
        race = null,
        version = public.city_journey_state.version + 1,
        updated_at = now();

  update public.city_life_users
     set state = p_life_state,
         version = version + 1,
         updated_at = now()
   where room_key = p_room and user_id = p_user;

  delete from public.city_life_reports
   where room_key = p_room and user_id = p_user;
  delete from public.city_life_job_progress
   where room_key = p_room and user_id = p_user;

  update public.city_sessions
     set position = p_position,
         draft = null,
         busy = false,
         speech = null,
         last_seen = now()
   where room_key = p_room and user_id = p_user;

  return true;
end;
$$;

revoke all on function public.city_player_reset(text,uuid,jsonb,jsonb,jsonb,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.city_player_reset(text,uuid,jsonb,jsonb,jsonb,jsonb,jsonb) to service_role;