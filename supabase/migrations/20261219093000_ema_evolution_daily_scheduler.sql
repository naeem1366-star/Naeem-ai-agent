create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'ema_evolution_cron_secret') then
    perform vault.create_secret(
      encode(gen_random_bytes(32), 'hex'),
      'ema_evolution_cron_secret',
      'Private authentication token for the EMA daily evolution worker'
    );
  end if;
end
$$;

create or replace function public.ema_evolution_cron_secret()
returns text
language sql
stable
security definer
set search_path = vault, pg_temp
as $$
  select decrypted_secret from vault.decrypted_secrets
  where name = 'ema_evolution_cron_secret' limit 1;
$$;

revoke all on function public.ema_evolution_cron_secret() from public, anon, authenticated;
grant execute on function public.ema_evolution_cron_secret() to service_role;

do $$
declare existing_job bigint;
begin
  select jobid into existing_job from cron.job where jobname = 'ema-evolution-daily' limit 1;
  if existing_job is not null then perform cron.unschedule(existing_job); end if;
end
$$;

select cron.schedule(
  'ema-evolution-daily',
  '0 4 * * *',
  $job$
    select net.http_post(
      url := 'https://ifloyzpvgjgmneqgcggu.supabase.co/functions/v1/agent-core/evolution/worker',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-ema-evolution-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'ema_evolution_cron_secret')
      ),
      body := jsonb_build_object('trigger', 'daily_cron', 'scheduled_at', now()),
      timeout_milliseconds := 90000
    );
  $job$
);
