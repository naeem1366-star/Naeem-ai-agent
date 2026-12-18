# EMA Plugin Center — Catalog and consent contract

This document defines the product contract for the Android Plugin Center. It is intentionally separate from the immutable EMA Original FastStream 151 release.

## User experience

- One catalog inside EMA, searchable and grouped by capability.
- Each plugin has exactly one primary action: Connect, Enable, Open app, or Coming soon. Never show a Connect action unless a real authorization/connection flow is implemented.
- For OAuth-capable providers, open the provider's official authorization screen in a secure browser/custom tab, request only the scopes needed, validate state/PKCE on the backend, then return to EMA with an explicit connected status.
- Show the account identity, granted permissions, last sync, and Disconnect/Revoke controls.
- No API-key or token copy/paste for providers with supported OAuth.
- For Android-only integrations, use documented Android intents, Sharesheet, App Links, and PackageManager visibility. Explain that these launch/share capabilities are not account-level API access.
- Every plugin is independently enabled/disabled and has a visible activity log. No hidden Accessibility or notification scraping.

## Catalog

### AI and creative tools
| Service | Intended capability | Connection class | Important boundary |
|---|---|---|---|
| Higgsfield | Image/video generation workflows and media results in EMA chat | Provider OAuth/API when officially available; otherwise explicit provider setup | Do not imply the Higgsfield ChatGPT connector automatically grants EMA access |
| Canva | Create/edit designs and return design links/assets | Official OAuth/API | Respect Canva scopes and user consent |
| Hoosha | Image, video, music and speech generation | Official account connection/API if offered | Keep provider credit/billing visible before paid generation |
| ChatGPT | Open/share content to the installed app; API-backed model route as a separate option | Android app handoff; separate API OAuth where officially supported | A ChatGPT app subscription is not automatically reusable by a third-party Android app |
| Gemini | Open/share to installed app; separate Gemini API route | Android app handoff; separate API auth | Google app subscription/features are not automatically exposed to EMA |
| Claude | Open/share to installed app; separate Claude API route | Android app handoff; separate API auth | Claude app subscription is not automatically reusable by EMA |
| DeepSeek / Grok / other model providers | In-chat model routing | Existing EMA provider adapters or official OAuth/API | Never label an API key connection as a connection to the installed app |

### Messaging and community
| Service | Intended capability | Connection class | Important boundary |
|---|---|---|---|
| WhatsApp Business | Receive/reply to business messages, templates and inbox | Meta OAuth / WhatsApp Business Cloud API | Requires Meta app configuration, business eligibility and permissions |
| Instagram Professional | Receive/reply to professional inbox messages | Meta OAuth / Instagram Messaging API | Requires eligible professional account and Meta permissions |
| Telegram | Bot-based inbox/notifications and supported bot actions | Telegram bot authorization/token flow | Bot access is not unrestricted personal-account access |
| Slack / Discord | Workspace messages and approved bot actions | Official OAuth | Workspace admin/member consent and scopes apply |

### Work and productivity
| Service | Intended capability | Connection class |
|---|---|---|
| Google Drive / Docs | Find, read, create and export user-authorized files | Google OAuth |
| Gmail | Search, draft and send email with explicit scopes/confirmation | Google OAuth |
| Google Calendar | Read/create/update events | Google OAuth |
| Microsoft OneDrive / Outlook / Calendar | User-authorized files, mail and events | Microsoft OAuth |
| Dropbox | User-authorized file access | Dropbox OAuth |
| Notion | Search and update authorized pages/databases | Notion OAuth |
| GitHub | Repositories, issues, pull requests and workflows | GitHub App/OAuth |

### Android device and app actions
- Open installed apps using package launch intents or verified App Links.
- Share text, images, video, documents and generated results using Android Sharesheet.
- Receive content explicitly shared to EMA through registered share targets.
- Use Android document/photo pickers for user-selected files.
- These actions do not grant background access to private app data or bypass the target app's own login/permissions.

## Connection state machine

`not_installed -> available -> authorizing -> connected -> enabled`

Failure and user cancellation return to `available`; revoked/expired grants become `reauthorization_required`. Android handoff plugins use `available -> enabled` and are labelled “Open/share” rather than “Account connected”.

## Security and billing rules

- OAuth authorization-code flow with PKCE where supported; state nonce and exact redirect URI validation.
- Provider secrets and refresh tokens stay server-side and encrypted at rest. Never return tokens to Android UI or logs.
- Store owner/account identity, granted scopes, expiry, and connection status only as needed.
- Disconnect revokes provider grants when supported and deletes local credentials.
- Ask for incremental scopes only when the user invokes a feature requiring them.
- Paid operations display provider, estimated cost/credits, and require user confirmation before execution unless the user has explicitly configured a spending policy.
- Sensitive actions (send message/email, delete file, publish content, payment/refund) require review/confirmation unless a separate safe automation policy explicitly permits them.
- Do not use Android Accessibility services, notification scraping, credential extraction, or private app database access as substitutes for official integrations.

## Delivery gates

1. Catalog and UX metadata.
2. OAuth start/callback/state validation for each provider family.
3. Encrypted credential storage and disconnect/revoke.
4. Provider-specific capability adapters and chat tool routing.
5. Billing/confirmation and activity log.
6. Unit/integration tests, Android build, and real-device validation.
7. Enable production actions only after provider review/permissions and end-to-end account testing.

The current Communication Hub branch contains the initial WhatsApp/Instagram inbox schema, webhook receiver, settings API, and Android settings UI. It is not yet a completed OAuth connection or outbound messaging implementation. The successful preview build proves compilation only; it does not prove live Meta account connectivity or message delivery.
