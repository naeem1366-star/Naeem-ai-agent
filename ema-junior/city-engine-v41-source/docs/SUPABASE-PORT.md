# Supabase port status — City 4.1

This branch is the PostgreSQL/Supabase port of the 4.1 city engine. It is additive and keeps the V4 city identity and world state.

## Deployed
- Migration `20261227170000_city_v41_postgres.sql` is applied to Supabase project `slfvjrekgomgilbbiyed`.
- 11 additive tables exist for life config/users, ledger, idempotency, reports, properties, titles, offers, gardens, orders and job progress.
- All new tables have RLS enabled; anon/authenticated have no direct privileges. The existing server-side service role is the writer.
- Player-owned records reference the existing `city_residents(room_key,user_id)`; resident numbers are display compatibility only.
- Existing V4 journey and field tables are unchanged.
- `junior-city-v4-api` deployed as version 6 with the PostgreSQL-backed `POST /v1/life` route and stable daily activity catalog.
- `junior-city-v4-web` deployed as version 3 and serves the 4.1 beta web assets plus the optional life panel. Asset smoke checks returned HTTP 200 for the entry page, city.js, skin.css and life-ui.js.
- The city life feature flag is enabled at stage 1. The UI is optional and appears as a separate city button. Reports are capped at three per day; they do not issue automatic credits.
- City credits are separate from legacy purchased wallet balances. No real-money trade/payment path is exposed.
- Family verification routes, face checks and mandatory guardian approval are not enabled.

## Scope of the first live slice
The currently live 4.1 slice is the daily life/activity panel and its persistent reports. The full 4.1 house upgrades, 51 jobs, market/property transactions, neighborhood gardens, office workflows and family portal are NOT yet ported to PostgreSQL or enabled. The city still uses the existing V4 account, movement, building and travel services.

## Remaining release gates
1. Port home/house, jobs, market, property and neighborhood logic to PostgreSQL transactions and idempotent writes.
2. Connect all 4.1 client actions to the corresponding Supabase routes.
3. Run authenticated mobile-WebView tests, account-continuity, repeated-request, concurrency and restart-persistence tests.
4. Enable each later stage only after its API and UI are complete and tested.
5. Keep family portal, face verification and real-money transactions disabled unless separately requested and designed.

Rollback for the currently live slice is `update public.city_life_config set enabled=false,stage=0 where room_key='main'`; additive tables remain. Do not remove or rewrite V4 tables.
