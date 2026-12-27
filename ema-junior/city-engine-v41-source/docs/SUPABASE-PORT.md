# Supabase port status — City 4.1

This branch is the PostgreSQL/Supabase port of the 4.1 city engine. It is intentionally additive.

## Completed
- Added migration `20261227170000_city_v41_postgres.sql`.
- Applied it to Supabase project `slfvjrekgomgilbbiyed`.
- Created the 4.1 state tables: config, life users, immutable-style ledger records, idempotency requests, activity reports, properties, titles, offers, gardens, orders and job progress.
- All new tables have RLS enabled and are inaccessible to anon/authenticated roles; the existing server-side service role is the only database writer.
- Every player-owned state row is linked to the existing `city_residents(room_key,user_id)` identity. The public resident number is a display/compatibility field, not the account key.
- Existing V4 journey and field state are not modified.
- The city life feature flag is initialized disabled at stage 0. No new UI or API route can accidentally expose incomplete features.
- City credits are separate from the legacy purchased wallet. No real-money trade/payment path is created.
- Family verification routes are intentionally not enabled.

## Not yet enabled
The upstream 4.1 engine uses SQLite-specific SQL and a single local writer. It cannot safely be pointed at the existing Postgres tables without a transactional adapter. The next implementation step is a PostgreSQL-backed `lifeStore` adapter and API route, then a paired 4.1 web-client deployment. The existing V4 web/API endpoints remain the live production path until those pass authenticated tests.

## Release gates
1. Port life/job/house/market logic to Postgres transactions and idempotent writes.
2. Connect the 4.1 client API bridge to the existing V4 launch/session identity.
3. Run account-continuity, repeat-request, concurrent-purchase, restart-persistence and mobile-WebView tests.
4. Only then enable stage 1. Later stages are enabled independently.
5. Keep family portal, face verification and real-money transactions disabled unless separately requested and designed.

Rollback is a feature-flag operation (`enabled=false, stage=0`); the additive tables are left in place. Do not remove or rewrite the V4 tables.
