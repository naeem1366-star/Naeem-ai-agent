alter table public.ema_payment_orders
  add column if not exists receipt_archived_at timestamptz;

do $$
declare
  v_definition text;
begin
  select pg_get_functiondef('public.ema_admin_dashboard_snapshot(uuid)'::regprocedure)
    into v_definition;

  v_definition := replace(
    v_definition,
    'left join public.ema_plans pl on pl.id=po.plan_id order by po.created_at desc limit 200',
    'left join public.ema_plans pl on pl.id=po.plan_id where po.receipt_archived_at is null order by po.created_at desc limit 200'
  );

  if position('po.receipt_archived_at is null' in lower(v_definition)) = 0 then
    raise exception 'Could not safely update ema_admin_dashboard_snapshot order filter';
  end if;

  execute v_definition;
end;
$$;
