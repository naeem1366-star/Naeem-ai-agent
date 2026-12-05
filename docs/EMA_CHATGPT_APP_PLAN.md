# EMA for ChatGPT — implementation plan

## Goal

Expose EMA as a first-party-style ChatGPT app through the Model Context Protocol (MCP), using the existing EMA backend as the source of truth. The Android app and ChatGPT app must share the same identity, model catalog, billing rules, and capability services; do not create a second wallet or bypass existing billing.

## Existing foundations

- Supabase Auth is the current EMA user identity provider.
- Cloudflare Worker `backend/auth-worker` already validates Supabase access tokens and hosts the chat gateway, wallet, billing, and market endpoints.
- Supabase Edge Functions include an authenticated agent-task intake endpoint.
- Chat requests must continue to pass through the existing server-side billing and provider-key protections.
- Payment gateway code and settings are out of scope for this integration.

## Target architecture

1. **EMA MCP resource server** — public HTTPS endpoint at `/mcp`, using Streamable HTTP, with tool discovery and invocation.
2. **OAuth 2.1 authorization layer** — authorization-code + PKCE (S256), resource/audience binding, refresh tokens, and scoped access. Prefer an established identity provider; do not invent or accept unsigned access tokens.
3. **EMA capability adapters** — call existing authenticated EMA services, never provider APIs directly from ChatGPT.
4. **Optional Apps SDK UI** — add an embedded interface only after the core MCP tools and authentication are reliable.
5. **Shared authorization and billing** — every call is scoped to the connected EMA user; paid operations must use existing EMA wallet/billing checks.

## Initial tool set

Read-only:
- `ema_profile` — connected account identity and safe profile summary.
- `ema_capabilities` — available EMA capability groups and current availability.
- `ema_model_catalog` — currently available chat models, without exposing provider secrets.
- `ema_wallet_summary` — the connected user's own balance and billing status.
- `ema_market_overview` — public market snapshot and analysis availability.

Actions (OAuth required; user confirmation where appropriate):
- `ema_chat` — send a message through the existing EMA chat gateway and its billing checks.
- `ema_create_agent_task` — create a durable agent task; report it as queued, never as completed.
- Future media tools — only after secure proxying, per-feature pricing, storage policy, and runtime tests exist.

## Security requirements

- OAuth 2.1 authorization-code flow with PKCE S256.
- Validate issuer, audience/resource, expiry, signature, and scopes on every request.
- No service-role key, provider key, or long-lived secret in the Android app or MCP responses.
- No cross-account data access; derive the user only from validated credentials.
- Explicit scopes for read and write operations.
- Idempotency for write operations; no duplicate task creation on retries.
- Mark tool annotations accurately; do not label actions read-only.
- Keep payment gateway integration untouched.

## Delivery phases

1. Contract and security design; identify the OAuth issuer and canonical public HTTPS hostname.
2. Implement MCP Streamable HTTP transport, discovery metadata, tool schemas, and protocol tests.
3. Implement OAuth linking and token validation; test account isolation and refresh behavior.
4. Connect the first read-only tools to existing EMA services.
5. Connect chat and agent task actions through existing authorization and billing controls.
6. Add optional Apps SDK UI, privacy/terms pages, deployment workflow, and production checks.
7. Test the deployed endpoint in ChatGPT and prepare directory-submission materials if desired.

## External setup still required

- A stable public HTTPS hostname controlled by EMA.
- A supported OAuth 2.1 identity-provider configuration (issuer, client registration/CIMD or DCR support, PKCE, refresh tokens, and resource parameter handling).
- Cloudflare deployment access and secrets for the chosen environment.
- ChatGPT account/workspace eligibility to add custom MCP apps.

## Acceptance criteria

- ChatGPT can initialize the MCP connection and discover tools.
- An unauthenticated user can see only public tool metadata and receives the correct OAuth challenge for protected tools.
- After linking, each tool sees only the connected EMA account.
- Chat requests cannot bypass EMA billing or provider-key isolation.
- Agent tasks are reported as queued until a real executor completes them.
- No secrets or private user data appear in logs, tool schemas, or error payloads.
- Automated protocol, authorization, account-isolation, and regression tests pass.

## Important product limitation

Building and deploying the server does not automatically make it available on every ChatGPT plan. Custom MCP app access depends on the current ChatGPT plan and workspace permissions. Verify eligibility in the target account before treating the connection as production-ready.
