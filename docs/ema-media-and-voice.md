# EMA paid media routing and always-ready voice assistant

## Free-first media routing

The Android app calls the authenticated Supabase Edge Function; it never holds an Experiential or NetArz API key.

- Image and video catalogs return callable Experiential `:free` models first, then NetArz models prefixed with `netarz:` as explicitly paid alternatives.
- Image generation defaults to `auto-free`; only callable Experiential free-only model IDs are sent to `/v1/images/generations`. An exhausted free allowance stops the request and never falls through to a paid provider.
- The in-app video creator uses Experiential `/v1/videos` jobs for free-only model IDs. The job id is namespaced internally so polling and MP4 download return through the authenticated EMA gateway.
- NetArz image/video routes are used only when the user explicitly selects a `netarz:` model. The UI displays the paid provider and its live per-second price before confirmation.

- `GET /v1/media/models?type=image|video` returns Experiential free-only models first and explicitly marked NetArz paid alternatives. `type=music` remains the live NetArz catalog.
- `POST /v1/media/music` proxies music generation to NetArz `/audio/music`.
- `POST /v1/media/videos` creates a free-only Experiential `/videos` job for `:free` IDs, or a NetArz `/videos` job only for a `netarz:` ID.
- `GET /v1/media/videos/{id}` polls a job owned by the authenticated EMA user through the provider that created it.
- `GET /v1/media/videos/{id}/content` streams the completed MP4 through the gateway.

The Edge Function reads `CHAT_PRIMARY_API_KEY` (legacy fallback `Netarz`) and `CHAT_PRIMARY_BASE_URL`. The NetArz catalog's live `pricing.per_request`, `pricing.per_minute`, and `pricing.per_second` values are used to estimate reservations. Wallet billing requires the existing EMA billing switch and USD-to-toman rate to be configured. Subscriptions and admins follow the existing paid-feature entitlement path. Asynchronous video reservations are settled after completion or released after failure.

Apply `supabase/migrations/0006_ema_media_jobs.sql` before deploying the updated Edge Function. The PixVerse website remains an optional external-service introduction only; the primary free video workflow stays inside EMA. Groq STT and Gisoo/NetArz Persian TTS remain unchanged until a verified free replacement passes Persian quality tests.

## EMA Life Assistant — target behavior

The intended user experience is a two-level, explicit opt-in voice workflow:

1. **Standby wake word:** while the user has enabled the foreground voice service, recognize “ایما” and reply with the prerecorded Persian phrase “در خدمتم”. This short acknowledgement must work offline and must not depend on Android Persian TTS being installed.
2. **Smart listening activation:** after the wake word, recognize “به گوش باش” and enter the clearly indicated smart-listening state. The green in-app control and persistent Android notification must show that this higher-privacy-impact mode is active.
3. **Smart listening stop:** recognize “شنود رو خاموش کن” (and the equivalent explicit stop phrase) and leave smart-listening mode, returning to wake-word standby. The user can also stop the foreground service immediately from the notification or app control.
4. **Analysis and routing:** while smart listening is active, identify relevant user-directed statements about nutrition, exercise, finance, work/projects, travel, and planning; prepare structured entries for the corresponding EMA spaces. Ambiguous or consequential entries must be shown for review/confirmation rather than silently committed.
5. **Network loss:** local wake-word recognition and the local “در خدمتم” sound remain available. Do not claim that online analysis works offline; queue only the minimum necessary user-approved structured data for later sync, and show its pending status.

### Privacy and platform requirements

- Smart listening is opt-in, visibly indicated, and stops immediately on the spoken stop phrase or the user's stop control.
- Explain the microphone behavior and the exact activation/stop phrases on first launch and in a dedicated “EMA Life Assistant” help screen.
- Do not continuously archive raw ambient audio. Process transient audio for speech recognition and retain only the minimum structured information needed for the feature, subject to the user's review and retention controls.
- Do not capture or upload bystander conversations without appropriate notice and consent. The UI must make it clear when the microphone is active.
- Android microphone foreground-service restrictions, notification permission, device-specific battery management, and force-stop behavior must be tested on physical devices. Never promise uninterrupted background operation.

### Implementation status

The current prototype below is **not yet** the full EMA Life Assistant. It now has a basic “به گوش باش” / “شنود رو خاموش کن” command state and can route recognized speech to the existing local food/workout tools. It still uses Android SpeechRecognizer in a restart loop (not a dedicated offline keyword-spotting model), does not guarantee that Persian recognition or speech playback is offline, and does not yet provide authenticated background GapGPT analysis or broad category routing for finance, work, travel, and planning. The onboarding and guided-tour text describe these limits explicitly. Do not advertise the full life-assistant capability as complete until those remaining parts are implemented and tested.
The user starts the voice assistant from the small sound-wave control beside the in-app microphone. Android requests microphone permission and starts `VoiceWakeService` as a microphone foreground service with an ongoing notification and a stop action.

The service listens for “ایما” (also accepts “ایما جان” and “hey ema”), greets the user, and then routes clear food and workout statements through the existing local `PersianAssistantIntentResolver`, `HealthAssistantTool`, and `SportsAssistantTool`. Food and exercise logs are stored locally; no cloud model is needed for those supported commands. For workouts, minutes and explicitly spoken calories are saved. Unrecognized or incomplete commands are not silently written.

Android may use on-device recognition when available. Otherwise the system recognizer can use network services despite the offline preference. The service cannot start listening until the user grants permission and starts it while the app is visible. Force Stop, OS microphone restrictions, battery optimization, or missing Persian recognition/TTS support can interrupt it. This is a foreground, user-controlled prototype rather than a hidden always-on listener.
