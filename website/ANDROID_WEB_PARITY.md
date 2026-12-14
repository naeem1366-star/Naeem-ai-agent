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
- The agent currently persists tasks in its queue; queued tasks are not represented as executed or completed.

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


## Source-of-truth audit — 2026-12-14 (Android release candidate 118-N)

This audit supersedes the older release-83 and release-108 inventories above. The comparison source is Android branch release/ema-118-N-20261214 (versionCode 118 / versionName 118-N), final compile-fix commit f76914394c23ac589ea6641c9521dd23c0e8772c. Android Actions run #2333 failed at Kotlin compilation in InlineVideoPlayer (a PlayerView property-shadowing error); the code was corrected to use this.player. Run #2334 (GitHub Actions run ID 49199587537) completed successfully: signed release APK build, package-size and bundled-intro verification, versioned Android release publication, and GitHub Pages website deployment all passed. This confirms the build/deploy workflow; it does not certify end-to-end behavior of all 38 tools.

### Current Android tool inventory

The EmaPlusUnifiedHub.kt source contains 38 tool IDs:

- Leisure: music, cinema, podcast, games.
- Smart: thinkroom, appbuilder, semantic, safety, markets, finance, instagram, news, settings, dna, planner, future, productlens, pccontrol.
- Create: image, professionalvideo, freevideo, video, musiccreation, album.
- Voice: chat, live, stt, tts, voicechanger.
- Life: health, medication, sport, travel, trail, journal, memory, emasocial, wrapped.

The web app maps all 38 IDs: 9 are served by core web views (cinema routes into Discover's movie mode; games, finance, settings, image, album, chat, health, and memory use dedicated core views), and the other 29 use ema-modules.js. A matching ID or screen is only UI coverage; it is not proof of behavioral parity.

### Web work started on 2026-12-14

Branch: feature/ema-web-tools-parity-20261214.

- Think Room: added web research through the authenticated /v1/search/web gateway, multi-angle AI analysis grounded in returned source snippets, visible source links, and saved output.
- Market Pulse: added a live public Binance 24-hour ticker view for BTC, ETH, BNB, SOL, XRP and DOGE, plus Frankfurter / ECB reference exchange rates for USD against EUR, GBP, CHF and JPY. It shows price/change, high/low, quote volume, source and capture time; the user can explicitly request an EMA analysis afterward. This is partial parity only: Yahoo, TGJU, TSETMC feeds and historical charts remain to be ported.
- News: added a web-search-backed result list through the authenticated /v1/search/web gateway, with source links and an explicit follow-up action for EMA summarization. This is not a continuous push feed or background news alert.
- Naeem Trail: added foreground browser GPS recording with permission handling, timestamped coordinates, accuracy, approximate distance calculation and workspace persistence. Browser background tracking and offline map tile support remain unavailable in this web implementation.
- Bumped the service-worker cache from v60 to v61 so existing web clients fetch the updated module script after deployment.
- Result persistence for Market Pulse, News, Think Room, AI-generated media, voice conversion, TTS, and saved podcast/music items is non-destructive: saving history no longer rerenders away the current result or preview.

### Current parity status (source review, not end-to-end certification)

- **Web core screens present; runtime parity still needs testing:** chat, finance, health, smart memory, image studio, image album, games, Discover/cinema, and settings.
- **Connected web actions present; provider/account testing still required:** image identification, video generation routes, free/pro video model catalogues, AI music generation, voice changer, Persian TTS, podcast catalogue/RSS playback, and EMA Social profile/consent/connection routes.
- **Partial web workflows:** Think Room (now has source search and saved analysis, but lacks Android's full project-management tabs), App Builder, Semantic Search, Content Safety, Instagram Analytics (manual metrics; no official Meta connection), Digital DNA, Planner/reminders, Future Lab, Product Lens price search, Sports, Travel, Journal, Wrapped, and the newly improved Market Pulse, News, and Trail.
- **Known material gaps:** PC Control does not yet reproduce Android's QR/PIN/certificate-fingerprint pairing and live WebSocket control; the web video editor previews clips but does not export a merged multi-clip MP4; Live Conversation is browser speech recognition plus server TTS rather than native full-duplex audio; Trail has no background GPS/offline maps; Market Pulse lacks several Android sources and history charts; News is search-on-demand rather than a verified continuous feed.
- Browser reminders depend on notification permission and the page remaining active. Web persistence must be tested with a signed-in account on a second browser/device before cloud-sync parity is declared.
- Paid media calls must preserve explicit model selection, cost disclosure and user confirmation. A tool must never trigger a paid provider request merely because its panel was opened.

### Acceptance gate for declaring migration complete

For each of the 38 tools, verify: entry/navigation, all inputs and validation, loading/progress, success result, failure and empty states, permissions, model/provider routing, explicit billing confirmation where applicable, save/edit/delete behavior, account sync across a second device, mobile layout, and real provider operation. Keep each tool marked partial until its relevant checks pass; do not infer completion from source code alone.


### Tool-by-tool migration tracker — 38 Android tools

| Android tool | Current web implementation | Status / remaining work |
|---|---|---|
| Music | Music discovery, search and previews | Partial; playback/favorites and signed-in testing |
| Cinema | Discover view in movie mode | Partial; title catalog, playback and region checks |
| Podcasts | Podcast search, RSS save, episode listing/playback | Partial; external RSS/CORS and account sync tests |
| Games | Dedicated Games core view | Partial; compare all Android game modes and saved sessions |
| Think Room | Web research, multi-angle AI analysis, source links, saved output | Partial; project tabs and project/task editing |
| App Builder | AI-generated product/technical brief | Partial; build/artifact workflow |
| Semantic Search | AI semantic analysis prompt | Partial; dedicated indexed corpus and ranked retrieval |
| Content Safety | AI safety review workflow | Partial; structured severity/report and media checks |
| Market Pulse | Live Binance ticker for six crypto assets plus Frankfurter / ECB reference FX | Partial; Yahoo, Frankfurter, TGJU, TSETMC, history charts and refresh tests |
| Finance | Dedicated Finance core view | Partial; ledger parity and cross-device sync |
| Instagram Analytics | Manual metrics and engagement analysis | Partial; official Meta connection remains absent |
| News | Source-linked on-demand web search and optional EMA summary | Partial; verified continuous feed and alerts |
| EMA Settings | Dedicated Settings core view | Partial; provider/model/privacy/diagnostics parity tests |
| Digital DNA | User-entered interests, skills and goals | Partial; Android source/confidence review and edit/delete parity |
| Notebook & Planner | Task records and browser reminders | Partial; reminder behavior requires active page and permission |
| Future Lab | AI thought-experiment workflow | Partial; all 12 experiences and saved-session parity |
| Product Lens / Real Price | Image identification and web price search | Partial; verified offer matching and currency normalization |
| PC Control | Connection settings only | Gap; QR/PIN pairing, certificate pinning and live remote control |
| Image Studio | Dedicated Image Studio core view | Partial; model catalog, reference inputs, costs and result save tests |
| Advanced Video Studio | Gateway model catalog, job submit/poll and MP4 retrieval | Connected; live provider/wallet test pending |
| Free Beginner Video | Free model filtering and gateway generation | Connected; real free quota/provider test pending |
| EMA Video Editor | Local clip preview | Gap; merged multi-clip MP4 export |
| AI Music Creation | NetArz model catalog and generation route | Connected; live provider/wallet/result persistence test pending |
| Image Album | Dedicated Album core view | Partial; delete/manage and cross-device parity |
| Text Chat | Dedicated Chat core view | Partial; history, attachments, model routing and mobile parity tests |
| Live Conversation | Browser speech recognition plus authenticated Persian TTS | Partial; not full-duplex live audio |
| Speech to Text | Browser speech recognition | Partial; file transcription and browser compatibility |
| Text to Speech | Authenticated Persian speech endpoint | Connected; voice catalog and download parity tests |
| Voice Changer | Gisoo model catalog and voice-change endpoint | Connected; live account/provider test pending |
| Health & Nutrition | Dedicated Health core view | Partial; nutrition accuracy, history and sync tests |
| Medication Reminders | Schedule records and browser notifications | Partial; active-page limitation and reminder history |
| Sports & Fitness | Activity records and AI assistance | Partial; detailed workout metrics and charts |
| Travel & Companions | Trip planning and saved travel records | Partial; expense/member parity and live travel data |
| Naeem Trail | Foreground GPS track recording, point accuracy and distance save | Partial; background GPS and offline maps |
| Daily Journal | Journal records, edit and delete | Partial; Android category/timeline and cloud-sync parity |
| Smart Memory | Dedicated Memory core view | Partial; approval, retention and account sync tests |
| EMA Social | Authenticated profile, consent, discovery and connection requests | Connected; multi-account consent-based E2E test pending |
| Weekly & Monthly Wrapped | AI summary over locally available finance/health/planner/sport/journal data | Partial; shared cloud dataset and calculation parity |

No row is marked complete yet: the full acceptance gate requires real signed-in account, provider, permission, billing and second-device tests. "Connected" means a web route and service integration are present in source, not that live operation has been certified.
