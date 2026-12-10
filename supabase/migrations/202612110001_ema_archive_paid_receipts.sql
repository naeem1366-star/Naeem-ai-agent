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
    'po.receipt_image_path,po.created_at,po.receipt_submitted_at,po.reviewed_at,po.reviewed_by
 from public.ema_payment_orders po',
    'po.receipt_image_path,po.created_at,po.receipt_submitted_at,po.reviewed_at,po.reviewed_by
 from public.ema_payment_orders po
 where po.receipt_archived_at is null'
  );

  if position('where po.receipt_archived_at is null' in lower(v_definition)) = 0 then
    raise exception 'Could not safely update ema_admin_dashboard_snapshot order filter';
  end if;

  execute v_definition;
end;
$$;
