-- EMA Junior: replace guardian-email activation with authenticated account access.
-- Live database patch applied directly through Supabase SQL execution.
-- Family consent and parent PIN remain on-device only; they are not identity proof.

create or replace function app_private.is_active_junior(p_user_id uuid)
returns boolean language sql stable security definer
set search_path = 'pg_catalog', 'public'
as $function$
  select exists (select 1 from public.profiles p
    where p.id = p_user_id and p.account_status = 'active');
$function$;

create or replace function app_private.bootstrap_junior_profile(
  p_handle text, p_display_name text, p_birth_year smallint, p_city_code text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
begin
  if v_uid is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_handle is null or p_handle !~ '^[a-z0-9_]{3,20}$' then raise exception 'invalid_handle' using errcode = '22023'; end if;
  if p_display_name is null or char_length(btrim(p_display_name)) not between 1 and 32 then raise exception 'invalid_display_name' using errcode = '22023'; end if;
  if p_birth_year is null or p_birth_year not between 2011 and 2016 then raise exception 'age_not_eligible' using errcode = '22023'; end if;
  if p_city_code is not null and char_length(p_city_code) > 32 then raise exception 'invalid_city_code' using errcode = '22023'; end if;
  insert into public.profiles (id, handle, display_name, birth_year, city_code, account_status)
  values (v_uid, lower(p_handle), btrim(p_display_name), p_birth_year, nullif(btrim(p_city_code), ''), 'active')
  on conflict (id) do update set
    account_status = case when public.profiles.account_status = 'pending_guardian' then 'active' else public.profiles.account_status end,
    updated_at = now();
  select * into v_profile from public.profiles where id = v_uid;
  if not found then raise exception 'profile_bootstrap_failed'; end if;
  insert into public.safety_preferences (user_id) values (v_uid) on conflict (user_id) do nothing;
  insert into public.reward_wallets (user_id) values (v_uid) on conflict (user_id) do nothing;
  return jsonb_build_object('profile_id', v_profile.id, 'handle', v_profile.handle,
    'display_name', v_profile.display_name, 'account_status', v_profile.account_status,
    'guardian_approval_required', false);
end;
$function$;

create or replace function public.bootstrap_junior_profile_admin(
  p_user_id uuid, p_handle text, p_display_name text, p_birth_year smallint, p_city_code text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
begin
  if auth.uid() is null or p_user_id is null or auth.uid() <> p_user_id then
    raise exception 'user_identity_mismatch' using errcode = '42501';
  end if;
  return app_private.bootstrap_junior_profile(p_handle, p_display_name, p_birth_year, p_city_code);
end;
$function$;

create or replace function app_private.submit_junior_post(
  p_user_id uuid, p_post_type text, p_body text, p_topic text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_post_id uuid; v_count integer;
begin
  if auth.uid() is null or p_user_id is null or auth.uid() <> p_user_id then
    raise exception 'user_identity_mismatch' using errcode = '42501';
  end if;
  if p_post_type not in ('question','project','achievement','discussion') then raise exception 'invalid_post'; end if;
  if p_body is null or char_length(btrim(p_body)) < 1 or char_length(p_body) > 3000 then raise exception 'invalid_body'; end if;
  if p_topic is not null and char_length(p_topic) > 48 then raise exception 'invalid_topic'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id and p.account_status = 'active') then raise exception 'account_not_active'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 0));
  select count(*) into v_count from public.posts p where p.author_id = p_user_id and p.created_at > now() - interval '24 hours';
  if v_count >= 5 then raise exception 'daily_post_limit'; end if;
  insert into public.posts(author_id, post_type, body, topic, moderation_status, visibility)
  values (p_user_id, p_post_type, btrim(p_body), nullif(btrim(p_topic), ''), 'pending', 'community')
  returning id into v_post_id;
  insert into public.moderation_reviews(content_kind, content_id, automated_signal, decision)
  values ('post', v_post_id, 'awaiting_human_review; not_published', 'pending');
  return jsonb_build_object('post_id', v_post_id, 'moderation_status', 'pending', 'published', false);
end;
$function$;

create or replace function app_private.request_junior_guardian(p_child_id uuid, p_guardian_email text)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_guardian_id uuid; v_link_id uuid;
begin
  if p_guardian_email is null or length(trim(p_guardian_email)) < 6 or length(trim(p_guardian_email)) > 254
     or trim(p_guardian_email) !~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then raise exception 'invalid_guardian_email'; end if;
  select u.id into v_guardian_id from auth.users u where lower(u.email) = lower(trim(p_guardian_email)) limit 1;
  if v_guardian_id is null then return jsonb_build_object('status', 'guardian_account_not_found'); end if;
  if v_guardian_id = p_child_id then raise exception 'guardian_must_be_a_different_account'; end if;
  if not exists (select 1 from public.profiles p where p.id=p_child_id and p.account_status='active') then raise exception 'child_profile_not_eligible'; end if;
  insert into public.guardian_links(child_id,guardian_user_id,consent_status,consent_scopes)
  values(p_child_id,v_guardian_id,'pending','{}'::jsonb)
  on conflict(child_id,guardian_user_id) do update set consent_status='pending',verified_at=null
  returning id into v_link_id;
  if not exists (select 1 from public.parent_approvals pa where pa.guardian_link_id=v_link_id and pa.approval_type='social_features' and pa.decision='pending') then
    insert into public.parent_approvals(guardian_link_id,child_id,approval_type,decision)
    values(v_link_id,p_child_id,'social_features','pending');
  end if;
  return jsonb_build_object('status','approval_requested');
end;
$function$;

update public.profiles set account_status = 'active', updated_at = now()
where account_status = 'pending_guardian';


-- Server-side consent gate: authenticated self-attestation, not identity verification.
create table if not exists public.junior_family_consents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  consent_version text not null,
  accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.junior_family_consents enable row level security;
drop policy if exists junior_family_consents_read_self on public.junior_family_consents;
create policy junior_family_consents_read_self on public.junior_family_consents
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.junior_family_consents from anon, authenticated;
grant select on public.junior_family_consents to authenticated;

create or replace function public.accept_junior_family_consent(p_consent_version text)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_consent_version is distinct from 'ema-junior-family-consent-v1' then raise exception 'invalid_consent_version' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid and p.account_status = 'active') then raise exception 'profile_not_active' using errcode = '42501'; end if;
  insert into public.junior_family_consents(user_id, consent_version, accepted_at)
  values(v_uid, p_consent_version, now())
  on conflict(user_id) do update set consent_version = excluded.consent_version, accepted_at = now();
  return jsonb_build_object('status','consent_recorded','consent_version',p_consent_version);
end;
$function$;
revoke all on function public.accept_junior_family_consent(text) from public, anon;
grant execute on function public.accept_junior_family_consent(text) to authenticated;

create or replace function app_private.is_active_junior(p_user_id uuid)
returns boolean language sql stable security definer
set search_path = 'pg_catalog', 'public'
as $function$
  select exists (
    select 1 from public.profiles p
    join public.junior_family_consents c on c.user_id = p.id
    where p.id = p_user_id and p.account_status = 'active' and auth.uid() = p_user_id
  );
$function$;

create or replace function app_private.submit_junior_post(
  p_user_id uuid, p_post_type text, p_body text, p_topic text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_post_id uuid; v_count integer;
begin
  if auth.uid() is null or p_user_id is null or auth.uid() <> p_user_id then raise exception 'user_identity_mismatch' using errcode = '42501'; end if;
  if p_post_type not in ('question','project','achievement','discussion') then raise exception 'invalid_post'; end if;
  if p_body is null or char_length(btrim(p_body)) < 1 or char_length(p_body) > 3000 then raise exception 'invalid_body'; end if;
  if p_topic is not null and char_length(p_topic) > 48 then raise exception 'invalid_topic'; end if;
  if not app_private.is_active_junior(p_user_id) then raise exception 'family_consent_required' using errcode = '42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 0));
  select count(*) into v_count from public.posts p where p.author_id = p_user_id and p.created_at > now() - interval '24 hours';
  if v_count >= 5 then raise exception 'daily_post_limit'; end if;
  insert into public.posts(author_id, post_type, body, topic, moderation_status, visibility)
  values (p_user_id, p_post_type, btrim(p_body), nullif(btrim(p_topic), ''), 'pending', 'community') returning id into v_post_id;
  insert into public.moderation_reviews(content_kind, content_id, automated_signal, decision)
  values ('post', v_post_id, 'awaiting_human_review; not_published', 'pending');
  return jsonb_build_object('post_id', v_post_id, 'moderation_status', 'pending', 'published', false);
end;
$function$;
