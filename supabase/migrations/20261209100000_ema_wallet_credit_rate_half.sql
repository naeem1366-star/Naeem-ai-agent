-- EMA wallet top-ups grant half the paid toman amount as EMA credits.
-- This affects only future approved payments; historical ledger entries are unchanged.
update public.ema_billing_settings
set credits_per_toman = 0.5
where singleton = true;
