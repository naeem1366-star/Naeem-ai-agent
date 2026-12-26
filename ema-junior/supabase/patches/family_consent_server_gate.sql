-- Follow-up SQL patch for authenticated family-consent enforcement.
-- The local PIN is never uploaded and does not prove a parent-child relationship.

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
 if not exists (select 1 from public.profiles p where p.id=v_uid and p.account_status='active') then raise exception 'profile_not_active' using errcode = '42501'; end if;
 insert into public.junior_family_consents(user_id,consent_version,accepted_at)
 values(v_uid,p_consent_version,now())
 on conflict(user_id) do update set consent_version=excluded.consent_version,accepted_at=now();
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
  join public.junior_family_consents c on c.user_id=p.id
  where p.id=p_user_id and p.account_status='active'
   and (auth.uid()=p_user_id or (auth.jwt()->>'role')='service_role')
 );
$function$;
