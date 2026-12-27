-- EMA Junior Academy: approvals record learning progress, not legacy city credits.
CREATE OR REPLACE FUNCTION public.city_academy_review(
  p_room text,
  p_work uuid,
  p_admin uuid,
  p_approve boolean,
  p_reply smallint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
declare w public.city_academy_work%rowtype;
begin
  if p_room <> 'main' or not exists (
    select 1 from public.city_academy_admins where user_id = p_admin
  ) then
    raise exception 'academy_admin_required';
  end if;
  if p_reply < 0 or p_reply > 7 or (p_approve and p_reply <> 0) or (not p_approve and p_reply = 0) then
    raise exception 'invalid_academy_feedback';
  end if;
  select * into w from public.city_academy_work
    where room_key = p_room and id = p_work for update;
  if not found or w.state <> 'pending' or w.submitted_at is null or w.submitted_at < now() - interval '7 days' then
    raise exception 'academy_review_conflict';
  end if;
  update public.city_academy_work
    set state = case when p_approve then 'yes' else 'no' end,
        reply = p_reply,
        reviewed_at = now(),
        body = case when p_approve and w.opt then w.body else '' end,
        pay = 0,
        updated_at = now()
    where id = p_work;
  insert into public.city_academy_events(room_key, work_id, actor, action, details)
    values(p_room, w.id, 'admin:' || p_admin::text,
      case when p_approve then 'approve' else 'reject' end,
      jsonb_build_object('reply', p_reply, 'pay', 0));
  return jsonb_build_object('ok', true, 'approved', p_approve, 'reward', null);
end;
$function$;
REVOKE ALL ON FUNCTION public.city_academy_review(text, uuid, uuid, boolean, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.city_academy_review(text, uuid, uuid, boolean, smallint) TO service_role;
