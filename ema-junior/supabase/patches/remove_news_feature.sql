-- Remove the retired EMA Junior news feed and its two-minute collector.
-- The news feature is intentionally removed from the product until a reviewed replacement is ready.
begin;
select cron.unschedule(1)
where exists (
  select 1 from cron.job
  where jobid = 1 and jobname = 'ema-junior-news-discovery-every-2m'
);
revoke all on function public.junior_news_feed_v1() from public, anon, authenticated;
drop function if exists public.junior_news_feed_v1();
drop function if exists app_private.junior_news_discover();
drop table if exists app_private.junior_news_discoveries;
drop table if exists app_private.junior_news_sources;
commit;
