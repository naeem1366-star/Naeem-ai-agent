create table if not exists public.junior_home_catalog (
 item_key text primary key check(item_key ~ '^[a-z0-9_-]{2,48}$'),
 name_fa text not null, category text not null check(category in ('living','bedroom','kitchen','bathroom','decor','electronics','outdoor')),
 description_fa text not null default '', price_credits integer not null check(price_credits>0), asset_key text not null,
 dimensions jsonb not null default '{}'::jsonb, active boolean not null default true, sort_order integer not null default 0, created_at timestamptz not null default now()
);
create table if not exists public.junior_home_inventory (
 user_id uuid not null references public.profiles(id) on delete cascade, item_key text not null references public.junior_home_catalog(item_key),
 quantity integer not null default 0 check(quantity>=0), updated_at timestamptz not null default now(), primary key(user_id,item_key)
);
create table if not exists public.junior_home_state (
 user_id uuid primary key references public.profiles(id) on delete cascade, level integer not null default 1 check(level between 1 and 5),
 rooms jsonb not null default '["living"]'::jsonb, updated_at timestamptz not null default now()
);
create table if not exists public.junior_home_placements (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 item_key text not null references public.junior_home_catalog(item_key), room_key text not null default 'living',
 x numeric(7,3) not null default 0, z numeric(7,3) not null default 0, rotation numeric(7,2) not null default 0,
 created_at timestamptz not null default now(), constraint junior_home_placement_coords check(abs(x)<=40 and abs(z)<=40 and rotation>=0 and rotation<360)
);
create index if not exists junior_home_placements_user_idx on public.junior_home_placements(user_id,room_key);
create table if not exists public.junior_home_purchases (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 item_key text not null references public.junior_home_catalog(item_key), quantity integer not null check(quantity between 1 and 10),
 credits_spent bigint not null check(credits_spent>0), balance_after bigint not null check(balance_after>=0),
 request_key text not null, created_at timestamptz not null default now(), unique(user_id,request_key)
);
alter table public.junior_home_catalog enable row level security;
alter table public.junior_home_inventory enable row level security;
alter table public.junior_home_state enable row level security;
alter table public.junior_home_placements enable row level security;
alter table public.junior_home_purchases enable row level security;
revoke all on public.junior_home_catalog,public.junior_home_inventory,public.junior_home_state,public.junior_home_placements,public.junior_home_purchases from anon,authenticated;
grant all on public.junior_home_catalog,public.junior_home_inventory,public.junior_home_state,public.junior_home_placements,public.junior_home_purchases to service_role;
insert into public.junior_home_catalog(item_key,name_fa,category,description_fa,price_credits,asset_key,dimensions,sort_order) values
('sofa_modern','مبل راحتی مدرن','living','مبل سه‌نفره با پارچهٔ باکیفیت',85,'sofa-modern','{"w":2.5,"d":0.95,"h":0.9}',10),
('sofa_corner','مبل ال‌شکل بزرگ','living','مبل گوشه‌ای بزرگ برای پذیرایی',145,'sofa-corner','{"w":3.2,"d":2.2,"h":0.9}',20),
('armchair','صندلی راحتی','living','صندلی تک‌نفرهٔ راحتی',42,'armchair','{"w":0.9,"d":0.9,"h":0.95}',30),
('coffee_table','میز جلو مبلی','living','میز چوبی پذیرایی',28,'coffee-table','{"w":1.2,"d":0.65,"h":0.42}',40),
('tv_console','میز تلویزیون','living','میز تلویزیون با قفسه',48,'tv-console','{"w":1.8,"d":0.45,"h":0.55}',50),
('double_bed','تخت دونفره','bedroom','تخت دونفره با تاج پارچه‌ای',110,'double-bed','{"w":2.1,"d":2.2,"h":0.65}',60),
('wardrobe','کمد لباس','bedroom','کمد دو در بزرگ',75,'wardrobe','{"w":1.6,"d":0.65,"h":2.1}',70),
('dining_table','میز غذاخوری','kitchen','میز شش‌نفره با صندلی',125,'dining-table','{"w":2.1,"d":1.0,"h":0.78}',80),
('fridge','یخچال','kitchen','یخچال فریزر دو در',95,'fridge','{"w":0.9,"d":0.8,"h":1.9}',90),
('kitchen_set','ست کابینت آشپزخانه','kitchen','کابینت زمینی و دیواری',180,'kitchen-set','{"w":3.0,"d":0.65,"h":2.2}',100),
('rug_persian','فرش ایرانی','decor','فرش طرح ایرانی',55,'rug-persian','{"w":2.4,"d":1.7,"h":0.03}',110),
('floor_lamp','چراغ ایستاده','decor','چراغ ایستادهٔ نور گرم',24,'floor-lamp','{"w":0.35,"d":0.35,"h":1.7}',120),
('wall_art','تابلو دیواری','decor','تابلو دکوراتیو',18,'wall-art','{"w":0.9,"d":0.08,"h":0.65}',130),
('television','تلویزیون هوشمند','electronics','تلویزیون صفحه‌تخت',135,'television','{"w":1.5,"d":0.12,"h":0.9}',140),
('desk_pc','میز کامپیوتر','electronics','میز کار به‌همراه نمایشگر',105,'desk-pc','{"w":1.4,"d":0.7,"h":0.75}',150),
('garden_set','ست مبلمان فضای باز','outdoor','میز و صندلی بالکن',88,'garden-set','{"w":2.0,"d":1.6,"h":0.8}',160)
on conflict(item_key) do update set name_fa=excluded.name_fa,category=excluded.category,description_fa=excluded.description_fa,price_credits=excluded.price_credits,asset_key=excluded.asset_key,dimensions=excluded.dimensions,sort_order=excluded.sort_order,active=true;
create or replace function public.junior_home_store_purchase(p_user_id uuid,p_item_key text,p_quantity integer,p_request_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_item public.junior_home_catalog%rowtype; v_balance bigint; v_total bigint; v_existing public.junior_home_purchases%rowtype;
begin
 if p_user_id is null or p_quantity is null or p_quantity<1 or p_quantity>10 or p_request_key is null or p_request_key !~ '^[a-zA-Z0-9_-]{16,80}$' then raise exception 'invalid_home_purchase'; end if;
 select * into v_existing from public.junior_home_purchases where user_id=p_user_id and request_key=p_request_key;
 if found then return jsonb_build_object('ok',true,'already_processed',true,'balance_credits',v_existing.balance_after,'item_key',v_existing.item_key,'quantity',v_existing.quantity); end if;
 select * into v_item from public.junior_home_catalog where item_key=p_item_key and active=true;
 if not found then raise exception 'home_item_unavailable'; end if;
 v_total:=v_item.price_credits::bigint*p_quantity;
 select balance_credits into v_balance from public.junior_wallets where user_id=p_user_id for update;
 if not found or v_balance<v_total then return jsonb_build_object('ok',false,'error','insufficient_credits','balance_credits',coalesce(v_balance,0),'required_credits',v_total); end if;
 v_balance:=v_balance-v_total;
 update public.junior_wallets set balance_credits=v_balance,updated_at=now() where user_id=p_user_id;
 insert into public.junior_credit_ledger(user_id,entry_type,credits_delta,balance_after,description,idempotency_key)
 values(p_user_id,'spend',-v_total,v_balance,'خرید وسیله برای خانه در فروشگاه ایما جونیور','home-store:'||p_request_key);
 insert into public.junior_home_inventory(user_id,item_key,quantity,updated_at) values(p_user_id,p_item_key,p_quantity,now())
 on conflict(user_id,item_key) do update set quantity=public.junior_home_inventory.quantity+excluded.quantity,updated_at=now();
 insert into public.junior_home_purchases(user_id,item_key,quantity,credits_spent,balance_after,request_key) values(p_user_id,p_item_key,p_quantity,v_total,v_balance,p_request_key);
 return jsonb_build_object('ok',true,'already_processed',false,'balance_credits',v_balance,'credits_spent',v_total,'item_key',p_item_key,'quantity',p_quantity);
end; $$;
revoke all on function public.junior_home_store_purchase(uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.junior_home_store_purchase(uuid,text,integer,text) to service_role;
create or replace function public.junior_home_upgrade(p_user_id uuid,p_request_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_home public.junior_home_state%rowtype; v_next integer; v_cost bigint; v_balance bigint; v_key text;
begin
 if p_user_id is null or p_request_key is null or p_request_key !~ '^[a-zA-Z0-9_-]{16,80}$' then raise exception 'invalid_home_upgrade'; end if;
 insert into public.junior_home_state(user_id) values(p_user_id) on conflict(user_id) do nothing;
 select * into v_home from public.junior_home_state where user_id=p_user_id for update;
 if v_home.level>=5 then return jsonb_build_object('ok',false,'error','max_home_level','level',v_home.level); end if;
 v_next:=v_home.level+1; v_cost:=case v_next when 2 then 150 when 3 then 300 when 4 then 600 when 5 then 1000 else 999999 end; v_key:='home-upgrade:'||p_request_key;
 if exists(select 1 from public.junior_credit_ledger where user_id=p_user_id and idempotency_key=v_key) then return jsonb_build_object('ok',true,'already_processed',true,'level',v_home.level); end if;
 select balance_credits into v_balance from public.junior_wallets where user_id=p_user_id for update;
 if not found or v_balance<v_cost then return jsonb_build_object('ok',false,'error','insufficient_credits','balance_credits',coalesce(v_balance,0),'required_credits',v_cost); end if;
 v_balance:=v_balance-v_cost; update public.junior_wallets set balance_credits=v_balance,updated_at=now() where user_id=p_user_id;
 insert into public.junior_credit_ledger(user_id,entry_type,credits_delta,balance_after,description,idempotency_key) values(p_user_id,'spend',-v_cost,v_balance,'ارتقای خانه در ایما جونیور',v_key);
 update public.junior_home_state set level=v_next,rooms=case when v_next=2 then '["living","bedroom"]'::jsonb when v_next=3 then '["living","bedroom","kitchen"]'::jsonb when v_next=4 then '["living","bedroom","kitchen","study"]'::jsonb else '["living","bedroom","kitchen","study","balcony"]'::jsonb end,updated_at=now() where user_id=p_user_id;
 return jsonb_build_object('ok',true,'level',v_next,'balance_credits',v_balance,'credits_spent',v_cost);
end; $$;
revoke all on function public.junior_home_upgrade(uuid,text) from public,anon,authenticated;
grant execute on function public.junior_home_upgrade(uuid,text) to service_role;
create or replace function public.junior_home_place_item(p_user_id uuid,p_item_key text,p_room_key text,p_x numeric,p_z numeric,p_rotation numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_home public.junior_home_state%rowtype; v_owned integer; v_placed integer; v_id uuid;
begin
 if p_user_id is null or p_room_key not in ('living','bedroom','kitchen','study','balcony') or p_x is null or p_z is null or p_rotation is null or p_rotation<0 or p_rotation>=360 then raise exception 'invalid_home_placement'; end if;
 select * into v_home from public.junior_home_state where user_id=p_user_id;
 if not found then insert into public.junior_home_state(user_id) values(p_user_id) returning * into v_home; end if;
 if not (v_home.rooms ? p_room_key) then raise exception 'home_room_locked'; end if;
 if abs(p_x)>(6+v_home.level*2) or abs(p_z)>(6+v_home.level*2) then raise exception 'home_position_out_of_bounds'; end if;
 select quantity into v_owned from public.junior_home_inventory where user_id=p_user_id and item_key=p_item_key;
 if not found then raise exception 'home_item_not_owned'; end if;
 select count(*) into v_placed from public.junior_home_placements where user_id=p_user_id and item_key=p_item_key;
 if v_placed>=v_owned then raise exception 'home_item_already_placed'; end if;
 insert into public.junior_home_placements(user_id,item_key,room_key,x,z,rotation) values(p_user_id,p_item_key,p_room_key,p_x,p_z,p_rotation) returning id into v_id;
 return jsonb_build_object('ok',true,'placement_id',v_id);
end; $$;
revoke all on function public.junior_home_place_item(uuid,text,text,numeric,numeric,numeric) from public,anon,authenticated;
grant execute on function public.junior_home_place_item(uuid,text,text,numeric,numeric,numeric) to service_role;
create or replace function public.junior_home_remove_placement(p_user_id uuid,p_placement_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_count integer;
begin
 delete from public.junior_home_placements where id=p_placement_id and user_id=p_user_id;
 get diagnostics v_count=row_count;
 if v_count=0 then raise exception 'home_placement_not_found'; end if;
 return jsonb_build_object('ok',true);
end; $$;
revoke all on function public.junior_home_remove_placement(uuid,uuid) from public,anon,authenticated;
grant execute on function public.junior_home_remove_placement(uuid,uuid) to service_role;
