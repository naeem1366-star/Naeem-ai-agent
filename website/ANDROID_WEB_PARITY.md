# EMA Android → Web parity register

Baseline: Android release branch `release/ema-83-welcome-fix-20261209` (versionCode 83 / versionName 83), web app `website/app.html` on `main`.

This register is the acceptance checklist for a faithful web port. A module is not considered migrated merely because its name or a placeholder card appears: its screens, inputs, validation, actions, persistence, error/loading/empty states, permissions, billing gates, and navigation must work on web.

## Current web baseline

Existing web views detected in `website/app.html`: Home, Chat, Finance, Health, Memory, Image Studio, Deep Research, Image Album, Games, Discover, Settings, Authentication. Existing cloud/auth and local persistence paths must be preserved and tested during migration.

## Android tool hub inventory

| Domain | Android tool | Required web parity | Initial web baseline |
|---|---|---|---|
| Leisure | Music listening | Discovery, search, artist/song details, preview/playback, favorites | Missing dedicated screen |
| Leisure | Cinema | Catalog, title details, legal availability, player/fullscreen states | Missing |
| Leisure | Podcasts | Search, RSS feed add, episode list, player, favorites | Missing |
| Leisure | Games | Interactive games, charades, assistant-guided play, challenge states | Partial |
| Smart | Think Room | Multi-perspective ideation, critique, web research, project/action plan | Missing |
| Smart | App Builder | App brief, requirements, generation/build workflow, artifacts/status | Missing |
| Smart | Semantic Search | Semantic query, result relevance, source/detail view | Missing |
| Smart | Content Safety | Text/media submission, findings, severity, explanation | Missing |
| Smart | Market Pulse | Asset prices, 24h/weekly trends, volume, risk, timestamps | Missing |
| Smart | Finance | Income/expense entry, categories, confirmation, reports, history | Partial |
| Smart | Instagram Analytics | Account metrics, engagement/reach analysis, recommendations, Meta connection status | Missing |
| Smart | News | Source-backed news feed, deduplication, categories, timestamps | Missing |
| Smart | EMA Settings | Providers, models, privacy, preferences, diagnostics | Partial |
| Smart | Digital DNA | User-approved interests/preferences, source/confidence, review/edit/delete | Missing |
| Smart | Notebook & Planner | Tasks, dates/times, reminders, completion, history | Missing |
| Smart | Future Lab | 12 thought experiences, inputs, outputs, saved sessions | Missing |
| Smart | Product Lens / Real Price | Image upload, product identification, Iranian/global price comparisons | Missing |
| Smart | PC Control | Desktop Bridge pairing, connection status, permission-scoped actions | Missing |
| Create | Image Studio | Model selection, prompt, references, generation, costs, results, save | Partial |
| Create | Advanced Video Studio | Model selection, text/image/video references, duration, cost, job status, result | Missing |
| Create | Free Beginner Video | Eligible free route, limits, generation status and result | Missing |
| Create | EMA Video Editor | Multi-clip import, preview, reorder, local MP4 export | Missing |
| Create | AI Music Creation | Prompt, model, duration/options, cost confirmation, generation/result | Missing |
| Create | Image Album | Saved assets, preview, delete/manage | Partial |
| Voice | Text Chat | Conversations, attachments, streaming, model/provider routing, history | Partial |
| Voice | Live Conversation | Mic permission, live session, interrupt/stop, connection/error states | Missing |
| Voice | Speech to Text | Audio/file input, transcription, language/status/result | Missing |
| Voice | Text to Speech | Text input, voice/model selection, cost confirmation, playback/download | Missing |
| Voice | Voice Changer | Audio input, model selection, conversion, playback/result | Missing |
| Life | Health & Nutrition | Food/portion logs, nutrition values, daily care, history; no guessed values | Partial |
| Life | Medication Reminders | Medication schedule, local/browser notification permission, reminder history | Missing |
| Life | Sports & Fitness | Text/voice workout logging, activity/duration/distance, confirmation/history | Missing |
| Life | Travel & Companions | Destination/date/companions/budget, clarification, saved itinerary | Missing |
| Life | Naeem Trail | Route planning, waypoints, GPS/browser geolocation, map/offline limitations | Missing |
| Life | Daily Journal | Chronological events and entries, add/edit/delete, history | Implemented web entry flow with category, event timestamp, mood, cloud workspace persistence, edit and delete; end-to-end account test pending |
| Life | Smart Memory | User-approved notes, review/edit/delete, use in future chats | Partial |
| Life | EMA Social | Consent-based profile, interests/skills/goals, discovery/matching, incoming/outgoing connection requests and decisions | Implemented web screen + authenticated `ema-social` Edge Function; end-to-end account test still pending |
| Life | Weekly & Monthly Wrapped | Data-backed weekly/monthly reports from finance, fitness and journal | Missing |

## Additional Android-wide screens and flows

- Welcome/onboarding and guided tour; Persian/English language selection; accessibility setup.
- Account/profile details, sign-in/sign-up/recovery/sign-out, session expiry and cross-device sync.
- Main assistant composer, text/image/file attachments, voice input, deep search, image mode, streaming and conversation manager (new/rename/archive/restore/delete/search).
- Provider/model configuration, secure settings, model catalogue, health/connection diagnostics.
- Wallet, credits, subscriptions, feature pricing, explicit paid-action confirmation and transaction history.
- Encrypted backup export and restore; preserve user data and explain web-specific file handling.
- Generated-media album and asset lifecycle.
- Support tickets, creator/about screen, welcome audio preference.
- Gemini/live provider and GISOO studio integrations where the server gateway supports them.
- Daily Pulse, Digital Twin, Crypto Advisor/Markets, Professional Video, Podcast, Music, Social Analytics, Product Lens, Travel, Sports, Trail, PC Bridge, support and admin/billing surfaces found in release 83 source.

## Acceptance gates for every migrated module

1. Inventory every Android screen, sub-screen, dialog, tab, menu, field, button, gesture, and navigation destination.
2. Port the complete user flow, not only the visible first screen.
3. Match validation, confirmations, loading, success, empty, offline, permission-denied, expired-session, and failure states.
4. Use the same backend/data model and authenticated account where supported; never silently fork user data into browser-only storage.
5. Keep API secrets server-side. Require explicit confirmation before paid actions and show the actual price/credit impact.
6. Implement responsive desktop/mobile layouts, Persian RTL and English LTR, keyboard accessibility, and browser permission handling.
7. Test each flow against Android release 83 behavior and verify persistence after refresh and a second device/session.
8. Mark a feature complete only after implementation and verification; explicitly identify platform-only limitations such as Android local notifications, background services, biometric auth, and native GPS behavior.

## Migration order

1. Shared foundation: navigation, responsive design system, localization, auth/session, shared API client, error handling, state/persistence, billing/permissions.
2. Core daily use: assistant/chat/history/attachments/voice, profile/DNA/memory/journal/planner, finance, health, sports, wrapped.
3. Creative and research: image, video, music, podcast, cinema, deep/semantic search, think room, news, safety.
4. Specialized spaces: social, travel/trail, markets/crypto, product lens, Instagram analytics, future lab, app builder, PC bridge, support/admin.
5. Full parity QA: every route and state, mobile/desktop, data sync, auth expiry, offline/slow network, billing confirmation, accessibility.

## Rules

- Do not delete or replace working web behavior without a regression test.
- Do not mark unavailable backend integrations as complete with a visual mock.
- Keep this register updated as each screen and acceptance gate is implemented and verified.

## Implementation progress — 2026-12-09

### Implemented in the web workspace

- Added a searchable/category-based feature hub with 38 Android hub tools plus 9 account/system spaces.
- Added responsive dedicated workspace layouts for the Android tools that did not previously have web routes. The workspace includes module-specific forms, validation, result panels, saved-record lists and deletion controls.
- Added cloud workspace persistence through authenticated `ema_profiles.preferences.web_workspace`; if cloud sync fails, the page reports that and keeps a local browser backup rather than claiming cloud sync succeeded.
- Added music discovery using the public iTunes Search API with preview playback and saved tracks.
- Added browser speech recognition and speech synthesis where supported, product-image identification through the secure vision route, local video previews, geolocation capture, and browser notifications for tasks/medication while the site remains open.
- Added account services: wallet catalog/orders/receipt submission, support ticket creation and replies, profile editing, administrator payment review (server-authorized), agent task intake, and conversation listing.\n- Expanded Daily Journal to capture a title, category, event date/time, narrative and mood; entries use the authenticated cloud workspace with local fallback only when cloud sync fails, and support editing and deletion.
- Added secure server routes for account profile, explicit memory items, learning events, workspace data, support tickets/messages, web search, AI provider/capability status, and explicit unavailable states for paid media routes.
- Fixed Android/web-compatible profile field names so Android's camelCase profile payload and the website's snake_case payload are both accepted.
- Updated the service-worker cache version and precached the module assets to prevent stale web code.

### Verified

- JavaScript syntax checked for both module bundles and the inline web application script.
- Supabase Edge Function `smooth-service` deployed successfully through version 115; support/profile/workspace routes use the authenticated account identity.\n- EMA Social has a dedicated responsive web screen (`ema-social.js` / `ema-social.css`) connected to the active `ema-social` Edge Function: profile editing, separate consent controls, public discoverability gates, discovery/matches, and incoming/outgoing connection requests. The server requires all consents and public visibility before a profile can be discovered.\n- The account services use dedicated `ema-account.js` screens and the same authenticated server routes for wallet, payment receipts, support, agent intake, profile and conversation listing.
- Latest website deployment for the journal update completed successfully: workflow run `48222991475` (commit `e10f2640db9583517f18afe4214a986436890038`); the workflow JavaScript validation step passed.
- The website's account/workspace and module assets are committed to the default branch.

### Explicitly not marked complete

- Image/video/music generation and paid AI routes remain blocked because the production billing switch is disabled and there are no active model price rows. The API now returns an explicit configuration message and does not debit a wallet.
- Live two-way voice, voice conversion, PC remote control, background notifications after the browser is closed, native GPS background tracking/offline maps, and multi-clip MP4 export still require their native/server integrations. Social discovery/matching is implemented in the web flow but still needs authenticated end-to-end QA with real consenting accounts.
- News and market modules currently provide AI-assisted analysis of supplied information; they do not claim a live verified news feed or market-price feed.
- Product image identification works through the secure vision route; automatic multi-store price comparison still requires a product-search provider.
- The authenticated `agent-core` backend now runs bounded multi-agent tasks, records specialist steps/events, can gather web research, and stores final outputs. Real account-based end-to-end and cost verification remain; it does not perform external side effects such as sending email or changing repositories.

### Next implementation sequence

1. Finish browser parity for conversation history, profile/preferences, and the remaining account screens.
2. Port the detailed media workflows once secure model catalog, price estimation, wallet reservation and provider execution are configured.
3. Add real integrations for social discovery, Desktop Bridge, market/news feeds, maps and offline/background capabilities.
4. Run end-to-end account-based tests for every module, including a second browser/device, session expiry, permissions, failed network, and data recovery.

### Web parity update — 2026-12-10

- Replaced the mobile bottom navigation with a right-side slide-out tool drawer. Its category list is generated from the same web parity registry used by the full tool hub, so the category names and tool counts stay aligned.
- Added a persistent response-model selector in EMA Settings. It is populated from the authenticated /v1/ai/providers inventory and only submits models enabled by the secure gateway. The gateway now supports a server-side allowlist via CHAT_FREE_MODELS; the default CHAT_FREE_MODEL remains available automatically. At deployment time, only the currently configured default free model is advertised, so additional choices require explicit server configuration.
- Replaced browser-default speech synthesis for assistant replies with authenticated playback through /v1/audio/speech, passing Persian-only speech instructions. Browser voices are no longer allowed to silently read Persian answers with an English voice.
- Updated the service-worker cache to v13 so installed web apps can fetch the new interface and scripts.
- Deployed smooth-service Edge Function version 119. Existing Android requests without a model field continue to use the configured default model.
- Website validation and GitHub Pages deployment succeeded on workflow run 48465871712 (commit 0f7cf7e40c2a67a88a674e57ab91a132ca7da3d2).

### Remaining verification for this update

- Test the drawer on a real phone at narrow viewport widths, including opening a category and navigating back to chat.
- Test Persian audio generation and playback with an authenticated account and confirm the provider returns audible Farsi rather than a silent/invalid audio file.
- Confirm the response model shown in Settings matches the model actually used in the gateway; add other model IDs only after configuring and verifying them server-side.
- The broader Android-to-web migration remains in progress. This UI/gateway update does not mark the remaining tool modules as complete; each still requires its own end-to-end feature and persistence checks.

### Web parity expansion — 2026-12-10 (continued)

- Health & Nutrition: expanded the web dashboard to match Android's body profile (height, weight, age, sex, activity and goal), BMI/BMR/TDEE estimates, daily calorie target, food bank with gram-based energy/protein/carbohydrate/fat calculations, meal tagging, water counter, walking estimate/log, manual entries and history deletion. Health profile and water count are stored with the existing authenticated profile preferences alongside health logs; browser-local storage remains a fallback when cloud sync is unavailable.
- Games: replaced the single arithmetic card with the Android Game Studio flow: two-team charades, word decks by category, 60-second timer, team turns and score, quick multiplication challenge and color-sequence memory game.
- Cinema discovery: added the Android curated film set, daily pick, mood/genre filters, synopsis and spoiler-free AI prompt handoff. The web version does not claim film streaming or licensing availability.
- Finance: added a monthly expense-by-category breakdown and proportion bars, matching Android's spending category summary.
- Conversation manager: expanded account conversation history to show active and archived conversations, resume a conversation into the main chat, rename, archive, restore and delete with confirmation. Operations use the authenticated user's Supabase row-level access.
- Service worker cache bumped to v15 for the expanded web modules.

### Verification status for continued migration

- Changes are committed to main. Automated JavaScript validation and GitHub Pages deployment succeeded on workflow run 48467718428 (commit 8ae16621be14cb038896aa12a7e76b787ea20ae6).
- The health formulas are estimates and are not medical diagnoses; walking calories are estimates based on distance and profile weight.
- Account-based persistence, conversation management permissions, and behavior on a real mobile browser still require end-to-end testing with a signed-in account.
- Remaining Android parity work includes media generation/editing integrations, full live two-way voice, browser background reminders, GPS/offline trail maps, verified news/market feeds, Desktop Bridge, and other remaining modules listed above.
### Voice parity expansion — 2026-12-10

- The dedicated Text-to-Speech tool and Live Conversation tool now use the same authenticated Persian speech endpoint as chat playback. Browser default speech synthesis has been removed from these web response paths, avoiding English voice fallback for Persian responses.
- Live Conversation continues to use browser speech recognition for microphone input (where supported), sends recognized Persian text through the secure chat gateway, plays the generated Persian audio, then resumes listening. It is not a native full-duplex WebRTC call; browser permission, foreground-tab and audio autoplay policies still apply.
- Live voice requests now inherit the selected chat model where the secure gateway allowlist permits it.
- Podcast: added public catalog search, saving a selected RSS feed, loading episode listings from the catalog, and in-browser episode playback when the catalog provides a playable episode URL. External RSS feed parsing still depends on the provider/browser exposing the feed or episode media URL.
- Voice tool consistency: the dedicated TTS and live conversation modules no longer call browser speech synthesis; they share the authenticated Persian speech endpoint. Live input still depends on browser speech recognition support and mic permission.

### Web parity update — 2026-12-10 (chat workspace and voice controls)

- Reworked the signed-in web app landing workspace to open directly into the chat; removed the promotional hero, dashboard cards and tool shortcuts from the chat landing surface. The old secondary tools card beneath the chat is gone.
- Kept tools in the existing category-aware side navigation and added a desktop collapse/expand control; mobile continues to use the slide-out drawer.
- Added a chat-type selector for text chat versus the existing web voice tool, and a persistent male/female Persian speech-voice preference.
- Extended the secure /v1/audio/speech gateway to request Persian voices for the selected gender and to retry only with voices matching that selection. Default remains male; female voice availability depends on the active Gisoo TTS model voice catalog.
- Updated the web service-worker cache to v26 and exposed the live, server-allowlisted chat model selector directly in the chat header; it stays synchronized with EMA Settings.
- The web voice tool remains browser-mediated speech recognition plus server TTS, not a native full-duplex live call. Full Android live voice parity is still not complete.
- Automated JavaScript validation and Pages deployment for the chat workspace update are pending verification; real-device layout and authenticated voice playback also remain to be tested.

## Source-of-truth audit — 2026-12-12 (Android release 108)

This audit supersedes the older version-83 baseline above for determining what is actually present in the current signed Android release.

- Android comparison source: release tag `ema-android-108-signed`, commit `3d6caa93d55931d20f22a46c4df75fdacf526ccc`.
- The Android `FeatureHub` in that release exposes **8 cards**: Finance, Smart Memory, Image Album, Health & Nutrition, Games, Cinema/Discover, Music, and Settings. The earlier statement that the current Android hub has 38 tools is not supported by this release's source and must not be used as the current count.
- Android main workspace also includes chat, image attachment/generation, deep search, voice input/output, conversation persistence, finance, health, games, cinema/music discovery, memory, image album, and connection settings.
- Website `app.html` currently contains **12 core views**; `ema-modules.js` defines **29 additional dedicated tool workspaces**. This is a larger web catalogue, not proof that all 29 are fully equivalent to Android tools.
- Website modules whose actions are implemented as AI prompt workflows are not equivalent to a dedicated connected service. The current prompt-driven set is: Think Room, App Builder, Semantic Search, Content Safety, Market Pulse analysis, Instagram Analytics (manual metrics), Future Lab, News analysis, Travel planning, Sports logging/analysis, Journal assistance, EMA Social suggestions, Wrapped, AI Music prompt creation, Professional Video prompt creation, and Free Beginner Video prompt creation.
- Confirmed code paths exist for music discovery/previews, browser speech recognition, authenticated Persian TTS, product image identification, podcast search/RSS saving, authenticated social profile/discovery/request flows, and workspace record persistence. These still need signed-in, real-device end-to-end tests where noted below.
- **Not full parity / not connected as a production action:** video generation, AI music generation, multi-clip MP4 export, Desktop Bridge command execution, native full-duplex live voice, voice changing, verified live news feed, live market-price feed, official Meta/Instagram account connection, and background/offline GPS/maps. Browser reminders require browser permission and the page to remain open.
- Product image identification is implemented; automatic, verified multi-store price comparison is not yet a complete production integration.
- Social profile/discovery routes exist, but real multi-account consent-based end-to-end testing remains pending.
- Finance/health/profile/account data and workspace persistence must be tested with a signed-in user and across a second browser/device before declaring full sync parity. Browser-local fallback is not the same as confirmed cloud sync.
- The previous Android-to-web matrix remains useful as a feature wish-list, but its version-83 labels and counts are historical. Mark a tool complete only after matching the current Android release's behavior and passing the acceptance gates above.


### Media tools connected to the secure gateway — 2026-12-12

- Web Professional Video and Free Video now load the live video model catalogue, submit generation jobs through `/v1/media/videos`, poll job status, and retrieve the finished MP4 through the authenticated gateway. The Free Video workspace filters to callable free Experiential models only; the Professional Video workspace exposes available free and explicitly selected paid models.
- AI Music now loads the live NetArz music catalogue and submits real generation requests through `/v1/media/music`. The workspace plays or links to provider audio URLs when the provider returns them.
- Voice Changer now loads the Gisoo audio voice-conversion catalogue and sends the selected audio file through the authenticated `/v1/audio/voice-change` endpoint.
- Fixed gateway routing that previously rejected NetArz music/video and free Experiential video before their provider handlers could run. Corrected per-second/per-minute/request cost estimation and normalized successful video job states before download settlement.
- Paid requests continue through the existing wallet reservation and settlement paths; free video is only shown when the provider returns a callable free model. These integrations still require live account/provider end-to-end testing with available model catalogues and wallet conditions.
- Supabase `smooth-service` deployed successfully as version 132. GitHub Pages deployment succeeded on workflow run 48948059788.


### Core web spaces — 2026-12-23

- Added first-class web-app navigation entries for EMA Plus, Plugins & Connectors, and Agents alongside the existing direct-to-chat workspace.
- EMA Plus reads the live billing catalog and subscription-order history from the existing authenticated billing API. Plan orders reuse the existing wallet order flow; the page does not claim that a pending order is an active subscription.
- Agents now have a direct entry in the web-app navigation and open the existing authenticated agent task queue. The current backend records and lists queued tasks; it does not yet execute them autonomously.
- Added a connector directory for Gmail, GitHub, Canva, Higgsfield, and Telegram Bot. Each connector is explicitly shown as not connected until secure OAuth/token storage and server-side actions are configured; no fake connected status or browser-side secrets are used.
- Added the new core-spaces assets to the service-worker precache and bumped the web cache to v61.

### Not marked complete

- Real OAuth connection and API execution for the listed connectors still require provider credentials, callback configuration, server-side token storage, scopes, and end-to-end account tests.
- Autonomous agent execution, tool permissions, approval checkpoints, and task-result delivery remain backend work; the current web entry is a real task queue, not an autonomous agent runtime.
- EMA Plus membership activation/expiry display remains dependent on a server endpoint that exposes the authenticated user's current subscription state. The page currently shows the live catalog and recorded subscription orders only.


### Core web execution update — 2026-12-23 (continued)

- Agent web workspace now reflects the deployed `agent-core` execution engine (version 48): task creation starts the multi-agent workflow, and the web UI can inspect live task status, specialist steps, event timeline, final output, and research sources. Sequential execution and roundtable collaboration are exposed as modes.
- The agent UI asks for explicit confirmation before starting because the active agent roster uses paid models and actual wallet usage depends on the number of model calls and output size. The UI does not invent an exact price estimate.
- Telegram is now the first live connector in the web connector center. It reads the authenticated bot/webhook status from the deployed `ema-telegram` function (version 14); an explicit user action can run the admin-protected setup route. The setup path does not expose the bot token to the browser.
- Gmail, GitHub, Canva and Higgsfield remain visible as connector targets but are honestly marked unconfigured until their OAuth callbacks, server-side token storage, scopes and actions are implemented.
- EMA Plus plan orders are submitted directly to the existing authenticated billing API from the Plus page; order history and the current credit balance are read from the same API. Active membership expiry still requires a dedicated subscription-status endpoint.

### Remaining verification

- Test one real agent task with an authenticated account, inspect its step/event/result records, and reconcile actual wallet debit against the model usage. The agent workflow is bounded to approximately 140 seconds and may fail if no callable paid model is available.
- Test Telegram status and setup with an administrator account; verify the bot webhook, account linking, message reply and image-confirm flow end to end.
- Complete OAuth and server-side actions for Gmail, GitHub, Canva and Higgsfield before enabling their connect buttons.


### Main web chat workspace update — 2026-12-24

- Added a unified floating composer for the primary web chat. Request categories are Chat, Image, Video, Music and App Builder; the existing secure chat/media request handlers remain the execution layer.
- Provider filtering is populated from the live model catalogue's `owned_by` metadata, and the model selector only shows models matching the selected provider/category. The internal secure gateway route identifiers remain unchanged; the UI does not expose the Gisoo transport label.
- Attachment, microphone, text/live mode and send controls now share one composer frame. EMA Plus, Tools and Security shortcuts remain independent controls without stacked card backgrounds.
- Renamed the agent workspace to **ایما اینتلیجنت / EMA Intelligent** while retaining the existing authenticated `agent-core` task workflow and its explicit cost confirmation.
- Existing wallet, credit top-up, subscription order and billing code was not changed.
- Added service-worker cache v65 and deployment/PR syntax checks for the new toolbar assets.
- Verification required before calling this fully complete: CI syntax checks, Pages deployment, then signed-in real-browser checks of live model catalogue filtering, chat response, inline image generation/editing, App Builder navigation and agent task execution. Wallet/subscription flows should be smoke-tested for regression but were not modified.
