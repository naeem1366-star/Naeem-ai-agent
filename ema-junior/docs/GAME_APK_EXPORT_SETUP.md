# EMA Junior — Standalone Game APK Export

The Game Studio exports each saved game version as a separately installable Android APK.

## Build flow

1. The authenticated app asks `junior-game-apk` to queue a project/version.
2. The Edge Function copies the already-validated HTML into the private `junior-game-builds` Storage bucket and records a queued job.
3. The GitHub Actions worker claims one queued job, downloads the HTML, packages it into the isolated WebView Android shell, signs it, and uploads the APK back to private Storage.
4. The app polls job status and opens a short-lived signed APK download URL when the build is complete.

Each game has its own Android application ID. A per-project signing key is stored in the private Storage bucket; its password is kept only in the service-role-only `junior_game_apk_signing` table. Do not expose that table or the Supabase service-role key to the Android client.

## One-time repository configuration

Add this repository Actions secret:

- `SUPABASE_SERVICE_ROLE_KEY`: the service-role secret key for Supabase project `slfvjrekgomgilbbiyed`.

The worker reads this secret only inside GitHub Actions. Never commit it, put it in app BuildConfig, or paste it into source files.

The scheduled worker runs every five minutes. GitHub only executes scheduled workflows from the repository's default branch, so merge the Junior development branch/PR to `main` when the APK worker is approved for release. A manual `workflow_dispatch` can also process the next queued job.

## Signing and updates

The first APK for a game creates a private signing key. Later versions of that same game reuse it and increment `versionCode`, so Android can install updates over the previous version. Different games use different package IDs and signing keys.

The APK is release-signed for direct installation. Play Store publishing may require a separate release/review process.
