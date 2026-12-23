-- Ensure social post submission is gated by authenticated family consent.
create or replace function app_private.submit_junior_post(
  p_user_id uuid, p_post_type text, p_body text, p_topic text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_post_id uuid; v_count integer;
begin
  if p_user_id is null then raise exception 'invalid_post'; end if;
  if p_post_type not in ('question','project','achievement','discussion') then raise exception 'invalid_post'; end if;
  if p_body is null or char_length(btrim(p_body)) < 1 or char_length(p_body) > 3000 then raise exception 'invalid_body'; end if;
  if p_topic is not null and char_length(p_topic) > 48 then raise exception 'invalid_topic'; end if;
  if not app_private.is_active_junior(p_user_id) then
    raise exception 'family_consent_required' using errcode = '42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 0));
  select count(*) into v_count from public.posts p
  where p.author_id = p_user_id and p.created_at > now() - interval '24 hours';
  if v_count >= 5 then raise exception 'daily_post_limit'; end if;
  insert into public.posts(author_id, post_type, body, topic, moderation_status, visibility)
  values (p_user_id, p_post_type, btrim(p_body), nullif(btrim(p_topic), ''), 'pending', 'community')
  returning id into v_post_id;
  insert into public.moderation_reviews(content_kind, content_id, automated_signal, decision)
  values ('post', v_post_id, 'awaiting_human_review; not_published', 'pending');
  return jsonb_build_object('post_id', v_post_id, 'moderation_status', 'pending', 'published', false);
end;
$function$;
revoke all on function app_private.submit_junior_post(uuid,text,text,text) from public, anon, authenticated;
grant execute on function app_private.submit_junior_post(uuid,text,text,text) to service_role;
