-- Keep the needs-decay function idempotent and explicit about its mood inputs.
create or replace function public.junior_sim_tick(p_room text,p_user uuid,p_resident_no integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.city_sim_states%rowtype; elapsed integer; mins integer; mood text;
begin
 if p_room<>'main' or p_user is null or p_resident_no<1 then raise exception 'invalid_sim_identity'; end if;
 insert into public.city_sim_states(room_key,user_id,resident_no) values(p_room,p_user,p_resident_no) on conflict(room_key,user_id) do nothing;
 select * into s from public.city_sim_states where room_key=p_room and user_id=p_user for update;
 elapsed:=greatest(0,least(21600,floor(extract(epoch from (now()-s.last_tick_at)))::integer));
 mins:=floor(elapsed/3.0)::integer;
 if mins>0 then
   s.hunger:=greatest(0,s.hunger-floor(mins*0.10)::integer);
   s.energy:=greatest(0,s.energy-floor(mins*0.075)::integer);
   s.social:=greatest(0,s.social-floor(mins*0.035)::integer);
   s.hygiene:=greatest(0,s.hygiene-floor(mins*0.055)::integer);
   s.fun:=greatest(0,s.fun-floor(mins*0.045)::integer);
   s.sim_minutes:=s.sim_minutes+mins;
   s.last_tick_at:=s.last_tick_at+make_interval(secs=>mins*3);
   s.version:=s.version+1;
 end if;
 mood:=case when least(s.hunger,s.energy,s.social,s.hygiene,s.fun)<15 then 'miserable'
   when s.energy<25 then 'tired' when s.hunger<25 then 'hungry'
   when s.hygiene<20 then 'uncomfortable' when s.social<20 then 'lonely'
   when s.fun<20 then 'bored' when greatest(s.hunger,s.energy,s.social,s.hygiene,s.fun)>75 then 'happy' else 'okay' end;
 if mood<>s.mood then s.mood:=mood; s.version:=s.version+1; end if;
 update public.city_sim_states set sim_minutes=s.sim_minutes,hunger=s.hunger,energy=s.energy,social=s.social,hygiene=s.hygiene,fun=s.fun,mood=s.mood,last_tick_at=s.last_tick_at,version=s.version,updated_at=now()
 where room_key=p_room and user_id=p_user;
 return to_jsonb(s);
end; $$;
revoke all on function public.junior_sim_tick(text,uuid,integer) from public,anon,authenticated;
grant execute on function public.junior_sim_tick(text,uuid,integer) to service_role;

create or replace function public.junior_sim_action(p_room text,p_user uuid,p_resident_no integer,p_action text,p_request_key text,p_career_key text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.city_sim_states%rowtype; old public.city_sim_actions%rowtype; cost integer:=0; reward integer:=0; msg text:=''; out jsonb;
begin
 if p_room<>'main' or p_user is null or p_resident_no<1 or p_request_key is null or p_request_key !~ '^[a-zA-Z0-9_-]{16,80}$' then raise exception 'invalid_sim_action'; end if;
 select * into old from public.city_sim_actions where room_key=p_room and user_id=p_user and request_key=p_request_key;
 if found then return old.result||jsonb_build_object('duplicate',true); end if;
 perform public.junior_sim_tick(p_room,p_user,p_resident_no);
 select * into s from public.city_sim_states where room_key=p_room and user_id=p_user for update;
 if p_action='career' then
   if p_career_key is null or p_career_key not in ('retail','teacher','doctor','chef','engineer','artist','athlete','gardener','mechanic','designer') then raise exception 'invalid_career'; end if;
   update public.city_sim_states set career_key=p_career_key,career_level=1,career_xp=0,version=version+1,updated_at=now() where room_key=p_room and user_id=p_user;
   msg:='career_selected';
 elsif p_action='eat' then
   if s.money<5 then raise exception 'sim_insufficient_money'; end if;
   update public.city_sim_states set hunger=least(100,hunger+38),money=money-5,sim_minutes=sim_minutes+20,version=version+1,updated_at=now() where room_key=p_room and user_id=p_user;
   cost:=5; msg:='meal_eaten';
 elsif p_action='sleep' then
   update public.city_sim_states set energy=least(100,energy+78),hunger=greatest(0,hunger-18),hygiene=greatest(0,hygiene-8),social=greatest(0,social-8),fun=least(100,fun+5),sim_minutes=sim_minutes+420,version=version+1,updated_at=now() where room_key=p_room and user_id=p_user;
   msg:='slept';
 elsif p_action='shower' then
   update public.city_sim_states set hygiene=least(100,hygiene+72),fun=least(100,fun+5),sim_minutes=sim_minutes+20,version=version+1,updated_at=now() where room_key=p_room and user_id=p_user;
   msg:='showered';
 elsif p_action='socialize' then
   update public.city_sim_states set social=least(100,social+28),fun=least(100,fun+10),energy=greatest(0,energy-5),sim_minutes=sim_minutes+25,version=version+1,updated_at=now() where room_key=p_room and user_id=p_user;
   msg:='socialized';
 elsif p_action='fun' then
   update public.city_sim_states set fun=least(100,fun+32),energy=greatest(0,energy-8),sim_minutes=sim_minutes+40,version=version+1,updated_at=now() where room_key=p_room and user_id=p_user;
   msg:='had_fun';
 elsif p_action='rest' then
   update public.city_sim_states set energy=least(100,energy+28),sim_minutes=sim_minutes+60,version=version+1,updated_at=now() where room_key=p_room and user_id=p_user;
   msg:='rested';
 elsif p_action='work' then
   if s.career_key='unemployed' then raise exception 'sim_no_career'; end if;
   reward:=25+(s.career_level*10);
   update public.city_sim_states set money=least(100000000,money+reward),career_xp=career_xp+30,career_level=least(10,career_level+case when career_xp+30>=s.career_level*100 then 1 else 0 end),hunger=greatest(0,hunger-12),energy=greatest(0,energy-18),social=greatest(0,social-8),hygiene=greatest(0,hygiene-8),fun=greatest(0,fun-10),sim_minutes=sim_minutes+180,version=version+1,updated_at=now() where room_key=p_room and user_id=p_user;
   msg:='work_shift_complete';
 else raise exception 'invalid_sim_action'; end if;
 select * into s from public.city_sim_states where room_key=p_room and user_id=p_user;
 out:=jsonb_build_object('ok',true,'action',p_action,'message',msg,'money_earned',reward,'money_spent',cost,'state',to_jsonb(s));
 insert into public.city_sim_actions(room_key,user_id,request_key,action_key,result) values(p_room,p_user,p_request_key,p_action,out);
 return out;
end; $$;
revoke all on function public.junior_sim_action(text,uuid,integer,text,text,text) from public,anon,authenticated;
grant execute on function public.junior_sim_action(text,uuid,integer,text,text,text) to service_role;