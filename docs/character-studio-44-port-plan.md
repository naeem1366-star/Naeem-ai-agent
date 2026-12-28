# EMA Junior 4.4 Character Studio — port plan

## Scope

Replace the existing in-game character-customization flow with the 4.4 Character Studio. Do **not** replace the city, world renderer, login, social features, school, vehicles, building tools, or the existing economy.

## Verified inputs

- The 4.4 main ZIP and Recovery ZIP were downloaded from the GitHub Release through a temporary GitHub Actions artifact and both ZIP integrity checks passed.
- The main package contains a standalone Node.js 22 / Three.js city application with modular source under `src/`, wardrobe data under `shared/wardrobe.js`, model assets under `models/`, and a Node/SQLite backend.
- The Recovery ZIP contains the 4.3 source archive and a Git bundle with `feature/ema-motors` and `feature/ema-character-studio`. It is source recovery, **not** a production database backup.
- The 4.4 QA report describes 34 face morph controls, 8 body measurements, 20 hairstyles, 145 wearable catalogue entries (24 free, 121 premium), and 166 standard GLB models plus Meshopt encodings. Its QA report explicitly does not certify physical Android performance or a 60 FPS target.

## Current production architecture

- The live city page loads `website/city/world/city-v51.js`, a compiled browser bundle; the corresponding modular source tree is not present beside it.
- City API and persistence are currently handled by the Supabase Edge Function `junior-city-v4-api` (Deno/TypeScript), not the standalone Node server in the 4.4 package.
- The existing profile API updates the legacy `city_residents.look` structure. The city economy is stored in Supabase tables such as `city_life_users` and `city_life_ledger`, with atomic operations through existing database RPCs.
- Therefore, copying the complete 4.4 application or its Node/SQLite backend into production would create a second city/backend/economy and is not an acceptable integration.

## Port strategy

1. Port only the Character Studio UI, procedural avatar/face/body/wardrobe modules, and required GLB/texture assets.
2. Keep the existing character/profile identity fields intact. Store the new appearance as an additive, versioned per-room/per-user record rather than replacing legacy profile data.
3. Add a Deno API action to the existing city Edge Function. Validate the wardrobe schema and ownership on the server. Premium purchases must debit the existing city wallet through an atomic, idempotent transaction; never create a second credit balance or trust client-supplied prices.
4. Render the saved appearance for the local player and remote residents while preserving existing roles, names, tools, cars, social behavior, and bots. Keep the legacy avatar as a fallback for old records and rollback.
5. Put all work behind a staging/feature gate on this branch. Do not deploy migrations to the hosted Supabase project or modify the production site from this branch.
6. Test with synthetic accounts and a disposable database. Verify free items, premium debit/receipt replay, ownership, save/rejoin, two-player visibility, old-profile compatibility, rollback, mobile portrait and landscape, and actual Android WebView performance before release.

## Current verification limitation

The ZIP archives pass structural integrity checks. The included QA report is documentation supplied with the package, not an independent production sign-off. Running `npm test` from this review environment is currently blocked because dependencies such as `three`, `sharp`, `pg`, and `meshoptimizer` are not installed. No live player data, production database, credentials, or hosted deployment were accessed.
