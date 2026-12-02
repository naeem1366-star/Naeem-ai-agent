-- Private receipt-image workflow for manual EMA payments.
alter table public.ema_payment_orders
  add column if not exists receipt_image_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ema-payment-receipts',
  'ema-payment-receipts',
  false,
  5242880,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "EMA users upload own pending order receipts" on storage.objects;
create policy "EMA users upload own pending order receipts"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'ema-payment-receipts'
  and exists (
    select 1
    from public.ema_payment_orders po
    where po.id::text = (storage.foldername(name))[1]
      and po.user_id = (select auth.uid())
      and po.status = 'pending'
  )
);

drop policy if exists "EMA admins can read own admin row" on public.ema_admin_users;
create policy "EMA admins can read own admin row"
on public.ema_admin_users
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "EMA owners and admins read payment receipts" on storage.objects;
create policy "EMA owners and admins read payment receipts"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'ema-payment-receipts'
  and (
    exists (
      select 1
      from public.ema_payment_orders po
      where po.id::text = (storage.foldername(name))[1]
        and po.user_id = (select auth.uid())
    )
    or exists (
      select 1 from public.ema_admin_users a
      where a.user_id = (select auth.uid())
    )
  )
);

create or replace function public.ema_admin_dashboard_snapshot(p_admin_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_result jsonb;
begin
  if not exists (select 1 from public.ema_admin_users where user_id = p_admin_id) then
    raise exception 'ADMIN_REQUIRED';
  end if;

  select jsonb_build_object(
    'generated_at', now(),
    'summary', jsonb_build_object(
      'users_total', (select count(*) from public.ema_profiles),
      'admins_total', (select count(*) from public.ema_profiles p join public.ema_admin_users a on a.user_id=p.user_id),
      'special_users_total', (select count(*) from public.ema_profiles p where not exists (select 1 from public.ema_admin_users a where a.user_id=p.user_id) and exists (select 1 from public.ema_payment_orders o where o.user_id=p.user_id and o.status='paid')),
      'normal_users_total', (select count(*) from public.ema_profiles p where not exists (select 1 from public.ema_admin_users a where a.user_id=p.user_id) and not exists (select 1 from public.ema_payment_orders o where o.user_id=p.user_id and o.status='paid')),
      'wallet_balance_total_toman', (select coalesce(sum(balance_toman), 0) from public.ema_wallets),
      'wallets_with_balance', (select count(*) from public.ema_wallets where balance_toman > 0),
      'paid_revenue_total_toman', (select coalesce(sum(amount_toman), 0) from public.ema_payment_orders where status = 'paid'),
      'paid_revenue_month_toman', (select coalesce(sum(amount_toman), 0) from public.ema_payment_orders where status = 'paid' and reviewed_at >= date_trunc('month', now())),
      'paid_orders_total', (select count(*) from public.ema_payment_orders where status = 'paid'),
      'orders_pending_count', (select count(*) from public.ema_payment_orders where status = 'pending'),
      'orders_pending_amount_toman', (select coalesce(sum(amount_toman), 0) from public.ema_payment_orders where status = 'pending'),
      'receipts_waiting_count', (select count(*) from public.ema_payment_orders where status = 'receipt_submitted'),
      'receipts_waiting_amount_toman', (select coalesce(sum(amount_toman), 0) from public.ema_payment_orders where status = 'receipt_submitted'),
      'subscriptions_total', (select count(*) from public.ema_subscriptions),
      'subscriptions_active', (select count(*) from public.ema_subscriptions where starts_at <= now() and ends_at > now()),
      'provider_cost_total_usd', (select coalesce(sum(cost_usd), 0) from public.ema_provider_cost_ledger),
      'provider_cost_month_usd', (select coalesce(sum(cost_usd), 0) from public.ema_provider_cost_ledger where created_at >= date_trunc('month', now()))
    ),
    'payment_status', (
      select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb)
      from (select status, count(*) as order_count, coalesce(sum(amount_toman), 0) as amount_toman
            from public.ema_payment_orders group by status order by status) s
    ),
    'provider_costs', (
      select coalesce(jsonb_agg(to_jsonb(p)), '[]'::jsonb)
      from (select provider, count(*) as event_count, coalesce(sum(cost_usd), 0) as cost_usd
            from public.ema_provider_cost_ledger group by provider order by sum(cost_usd) desc) p
    ),
    'users', (
      select coalesce(jsonb_agg(to_jsonb(u)), '[]'::jsonb)
      from (
        select p.user_id, p.email, p.phone, p.status, p.created_at,
               coalesce(nullif(au.raw_user_meta_data->>'full_name',''), nullif(au.raw_user_meta_data->>'name',''), nullif(au.raw_user_meta_data->>'display_name',''),
                 case when a.user_id is not null then 'مدیر' else split_part(coalesce(p.email,''),'@',1) end) as display_name,
               (a.user_id is not null) as is_admin,
               exists(select 1 from public.ema_payment_orders po where po.user_id=p.user_id and po.status='paid') as has_paid_once,
               (select count(*) from public.ema_payment_orders po where po.user_id=p.user_id and po.status='paid') as paid_orders_count,
               (select coalesce(sum(po.amount_toman),0) from public.ema_payment_orders po where po.user_id=p.user_id and po.status='paid') as total_paid_toman,
               case when a.user_id is not null then 'manager'
                    when exists(select 1 from public.ema_payment_orders po where po.user_id=p.user_id and po.status='paid') then 'special'
                    else 'normal' end as account_type,
               case when a.user_id is not null then 'مدیر'
                    when exists(select 1 from public.ema_payment_orders po where po.user_id=p.user_id and po.status='paid') then 'کاربر ویژه'
                    else 'کاربر عادی' end as account_type_label,
               coalesce(w.balance_toman, 0) as balance_toman,
               coalesce(cw.balance_credits, 0) as balance_credits,
               (select count(*) from public.ema_subscriptions ss where ss.user_id=p.user_id and ss.starts_at <= now() and ss.ends_at > now()) as active_subscriptions,
               (select pl.name from public.ema_subscriptions ss left join public.ema_plans pl on pl.id=ss.plan_id
                 where ss.user_id=p.user_id and ss.starts_at <= now() and ss.ends_at > now()
                 order by ss.ends_at desc limit 1) as active_plan_name,
               (select ss.ends_at from public.ema_subscriptions ss where ss.user_id=p.user_id and ss.starts_at <= now() and ss.ends_at > now()
                 order by ss.ends_at desc limit 1) as subscription_ends_at
        from public.ema_profiles p
        left join auth.users au on au.id=p.user_id
        left join public.ema_admin_users a on a.user_id=p.user_id
        left join public.ema_wallets w on w.user_id=p.user_id
        left join public.ema_credit_wallets cw on cw.user_id=p.user_id
        order by p.created_at desc
      ) u
    ),
    'orders', (
      select coalesce(jsonb_agg(to_jsonb(o)), '[]'::jsonb)
      from (
        select po.id, po.user_id, p.email, p.phone, po.order_type, po.plan_id,
               pl.name as plan_name, po.amount_toman, po.status,
               po.payment_reference, po.receipt_note, po.receipt_image_path,
               po.created_at, po.receipt_submitted_at, po.reviewed_at, po.reviewed_by
        from public.ema_payment_orders po
        left join public.ema_profiles p on p.user_id = po.user_id
        left join public.ema_plans pl on pl.id = po.plan_id
        order by po.created_at desc limit 200
      ) o
    ),
    'subscriptions', (
      select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb)
      from (
        select es.id, es.user_id, p.email, p.phone, es.plan_id, pl.name as plan_name,
               es.starts_at, es.ends_at, es.payment_order_id,
               (es.starts_at <= now() and es.ends_at > now()) as is_active
        from public.ema_subscriptions es
        left join public.ema_profiles p on p.user_id = es.user_id
        left join public.ema_plans pl on pl.id = es.plan_id
        order by es.created_at desc limit 100
      ) s
    ),
    'recent_audit', (
      select coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb)
      from (select id, actor_user_id, action, target_user_id, details, created_at
            from public.ema_audit_log order by created_at desc limit 50) a
    )
  ) into v_result;
  return v_result;
end;
$function$;

revoke all on function public.ema_admin_dashboard_snapshot(uuid) from public, anon, authenticated;
grant execute on function public.ema_admin_dashboard_snapshot(uuid) to service_role;
