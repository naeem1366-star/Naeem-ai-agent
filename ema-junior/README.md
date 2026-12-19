# EMA Junior

Independent Android application for ages 10–15, maintained inside the existing `Naeem-ai-agent` repository under `ema-junior/`.

## Repository safety

- This project is isolated from the existing EMA application.
- It is developed on the `ema-junior-development` branch.
- Existing root `app/`, `supabase/`, `website/`, and root workflows are not overwritten.

## Android app

Native Kotlin + Jetpack Compose, Material 3, Persian RTL, min SDK 26, package `com.ema.junior`.

## Supabase configuration

The app reads only the public Supabase URL and publishable/anon key at build time:

- `JUNIOR_SUPABASE_URL`
- `JUNIOR_SUPABASE_ANON_KEY`

For local builds, create `android/local.properties` (never commit it):

```properties
junior.supabase.url=https://YOUR_PROJECT.supabase.co
junior.supabase.anon_key=YOUR_PUBLISHABLE_OR_ANON_KEY
```

Never put a service-role key in the Android app.

## Build

GitHub Actions workflow `ema-junior-android.yml` builds the debug APK from this directory and uploads it as an artifact.
