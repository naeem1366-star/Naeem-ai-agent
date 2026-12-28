
create or replace function public.city_life_job_finish(
 p_room text,p_user uuid,p_request_ref text,p_job_key text,p_amount integer,p_state jsonb
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_pocket integer; v_vault integer; v_exists boolean;
begin
 if p_room is null or p_room<>'main' or p_request_ref is null or length(p_request_ref)<20 or length(p_request_ref)>180
 or p_job_key is null or p_job_key not in ('shop','post','garden','clinic','school','library','lab','cafe','art','garage','hotel','fire','build','sports','hall')
 or p_amount is null or p_amount<1 or p_amount>40 or jsonb_typeof(p_state)<>'object'
 then raise exception 'invalid_job_payout'; end if;
 select pocket,vault into v_pocket,v_vault from public.city_life_users where room_key=p_room and user_id=p_user for update;
 if not found then raise exception 'city_life_user_missing'; end if;
 select exists(select 1 from public.city_life_ledger where room_key=p_room and user_id=p_user and request_ref=p_request_ref) into v_exists;
 if v_exists then return jsonb_build_object('duplicate',true,'pocket',v_pocket,'vault',v_vault); end if;
 if v_pocket+p_amount>10000000 then raise exception 'city_life_wallet_limit'; end if;
 update public.city_life_users set pocket=pocket+p_amount,state=p_state,version=version+1,updated_at=now()
 where room_key=p_room and user_id=p_user returning pocket,vault into v_pocket,v_vault;
 insert into public.city_life_ledger(room_key,user_id,request_ref,kind,amount,saved,pocket_balance,vault_balance,source)
 values(p_room,p_user,p_request_ref,'work',p_amount,0,v_pocket,v_vault,'earned');
 insert into public.city_life_job_progress(room_key,user_id,job_key,completed_count,last_completed_at,best_score,updated_at)
 values(p_room,p_user,p_job_key,1,now(),p_amount,now())
 on conflict(room_key,user_id,job_key) do update set completed_count=public.city_life_job_progress.completed_count+1,last_completed_at=now(),best_score=greatest(public.city_life_job_progress.best_score,excluded.best_score),updated_at=now();
 return jsonb_build_object('duplicate',false,'pocket',v_pocket,'vault',v_vault);
end; $$;
revoke all on function public.city_life_job_finish(text,uuid,text,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.city_life_job_finish(text,uuid,text,text,integer,jsonb) to service_role;


create or replace function public.city_life_state_apply(
 p_room text,p_user uuid,p_request_ref text,p_expected_version bigint,p_state jsonb,
 p_kind text default null,p_amount integer default 0,p_peer uuid default null,p_peer_state jsonb default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare u public.city_life_users%rowtype; v public.city_life_users%rowtype; n integer; prior public.city_life_requests%rowtype;
begin
 if p_room<>'main' or p_request_ref is null or length(p_request_ref)<16 or length(p_request_ref)>180
 or jsonb_typeof(p_state)<>'object' or p_amount<0 or p_amount>10000
 or (p_amount>0 and p_kind not in ('gift','trade','order','supply','grow','helper','speed','sale','rent'))
 or (p_peer is not null and p_peer=p_user) then raise exception 'invalid_life_state_action'; end if;
 select * into prior from public.city_life_requests where room_key=p_room and actor=p_user::text and request_key=p_request_ref;
 if found then
   select * into u from public.city_life_users where room_key=p_room and user_id=p_user;
   return jsonb_build_object('duplicate',true,'pocket',u.pocket,'vault',u.vault,'state',u.state);
 end if;
 select * into u from public.city_life_users where room_key=p_room and user_id=p_user for update;
 if not found then raise exception 'life_user_not_found'; end if;
 if u.version<>p_expected_version then raise exception 'life_state_conflict'; end if;
 if p_peer is not null then
   select * into v from public.city_life_users where room_key=p_room and user_id=p_peer for update;
   if not found then raise exception 'life_peer_not_found'; end if;
   if p_amount<1 or u.pocket<p_amount or v.pocket+p_amount>10000000 then raise exception 'life_transfer_balance'; end if;
   update public.city_life_users set pocket=pocket-p_amount,version=version+1,updated_at=now() where room_key=p_room and user_id=p_user;
   update public.city_life_users set pocket=pocket+p_amount,state=coalesce(p_peer_state,state),version=version+1,updated_at=now() where room_key=p_room and user_id=p_peer;
   insert into public.city_life_ledger(room_key,user_id,request_ref,kind,peer_user_id,amount,saved,pocket_balance,vault_balance,source)
   values(p_room,p_user,p_request_ref,p_kind,p_peer,-p_amount,0,u.pocket-p_amount,u.vault,'earned');
   insert into public.city_life_ledger(room_key,user_id,request_ref,kind,peer_user_id,amount,saved,pocket_balance,vault_balance,source)
   values(p_room,p_peer,p_request_ref||':peer',p_kind,p_user,p_amount,0,v.pocket+p_amount,v.vault,'earned');
   update public.city_life_users set state=p_state,version=version+1,updated_at=now() where room_key=p_room and user_id=p_user;
   n:=u.pocket-p_amount;
 else
   n:=u.pocket-p_amount;
   if n<0 or n>10000000 then raise exception 'life_wallet_balance'; end if;
   update public.city_life_users set state=p_state,pocket=n,version=version+1,updated_at=now() where room_key=p_room and user_id=p_user;
   if p_amount>0 then
    insert into public.city_life_ledger(room_key,user_id,request_ref,kind,amount,saved,pocket_balance,vault_balance,source)
    values(p_room,p_user,p_request_ref,coalesce(p_kind,'adjust'),-p_amount,0,n,u.vault,'earned');
   end if;
 end if;
 insert into public.city_life_requests(room_key,actor,request_key,fingerprint,request_ref)
 values(p_room,p_user::text,p_request_ref,p_request_ref,p_request_ref);
 return jsonb_build_object('duplicate',false,'pocket',n,'vault',u.vault);
end; $$;
revoke all on function public.city_life_state_apply(text,uuid,text,bigint,jsonb,text,integer,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.city_life_state_apply(text,uuid,text,bigint,jsonb,text,integer,uuid,jsonb) to service_role;
