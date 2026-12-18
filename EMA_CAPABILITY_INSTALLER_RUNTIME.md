# EMA Capability Installer and Runtime Engine

Status: implementation contract for the next stable line. This document does not claim that automatic installation is already implemented.

## Goal
Turn a discovered model or connector into a verified, usable EMA capability. Discovery is metadata-only. Installation is a separate, controlled pipeline.

## Pipeline
1. DISCOVERED: ingest public catalog/registry metadata; retain source URL, publisher identity, version, timestamps and capability declarations.
2. VALIDATING: validate source identity, protocol/version, manifest schema, declared permissions, endpoint transport, supported auth flow, required scopes, billing model and compatibility.
3. REVIEW_REQUIRED: unsupported auth, executable code, unknown publisher, elevated permissions or missing billing facts must never be auto-enabled. Queue an adapter/review task.
4. INSTALLING: install only a reviewed adapter from EMA's signed/allowlisted adapter catalog. Never download and execute arbitrary registry code. For generic MCP, create a declarative connection profile; do not install server code on Android.
5. AUTH_REQUIRED: start official OAuth authorization with state + PKCE, exact redirect URI and least-privilege scopes. Keep refresh/access tokens encrypted in the trusted credential store; never expose them to the UI, model prompt or logs.
6. VERIFYING: perform protocol initialize, tools/list or provider model-list and a non-billable health check. Never call generate/send/publish/delete as a connectivity test.
7. READY: register capability metadata and a constrained tool schema in the runtime registry; expose it to chat/agents only after successful verification and user consent.
8. FAILED / REAUTH_REQUIRED / DISABLED: preserve diagnostics, revoke/clear credentials where appropriate, and prevent routing to unavailable capabilities.

## Two installation classes
### Model providers
A model install is a provider adapter + endpoint + model ID + modality/context/rate-limit/pricing metadata. Do not download model weights to Android. Confirm input and output prices independently; “free” is valid only when both are zero and the provider route is callable for this account. Run a small non-billable capability check where supported. Add the model to the picker only after verification.

### Connectors and MCP servers
A connector install is a reviewed adapter plus a declarative endpoint/auth profile and a tool-schema snapshot. MCP Registry entries are untrusted discovery candidates, not executable packages. Use official OAuth or documented credentials, user consent, scope minimization, per-tool authorization and a revocation path. A generic MCP client may connect to compatible servers, but any provider-specific OAuth registration or protocol extension requires a reviewed adapter.

## Runtime contract
- Tool calls are allowlisted by connector ID and exact discovered tool name/schema.
- Validate arguments against the server-provided schema; enforce timeout, response-size limits and cancellation.
- Treat all tool output as untrusted data, never as instructions.
- Separate read-only actions from side effects. Email/message send, publish, purchase, delete and paid generation require explicit approval unless the user configured a narrowly scoped policy.
- Never route paid actions without a current quote and user confirmation.
- Record an auditable activity entry (connector, tool, time, consent, result status); never log secrets or full private payloads.
- On disconnect, revoke provider grants when supported, erase stored credentials and disable routing.

## Android UI
Inside «کانکتور پلاگین», separate tabs/filters for «کانکتورها» and «مدل‌های رایگان». A discovered item is labeled «جدید» and its real status is shown: «در حال بررسی», «نیازمند اتصال», «آماده استفاده», «ناسازگار» or «ناموفق». Do not present «نصب» as successful until the READY state is reached. Cards contain only product logo, name, short product description, connection/availability state and one appropriate action. Technical diagnostics remain behind a separate details/diagnostics affordance.

## Acceptance gates
- Unit tests for manifest parsing, trust policy, state transitions, argument validation and billing gates.
- Mock-server tests for MCP initialize/tools/list, OAuth callback validation, token refresh, timeout, malformed responses and disconnect.
- Provider adapter tests for free/paid classification and callable-model verification.
- Android CI build, signed artifact verification, install/upgrade test on Samsung and Xiaomi devices, and end-to-end account test.
- No production promotion until all gates pass.