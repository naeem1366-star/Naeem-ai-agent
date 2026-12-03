# EMA Connectors / Plugin Directory

## Goal

Give EMA a ChatGPT-like integrations experience: users can connect external services, grant specific permissions, and let EMA's central agent call those services as tools. This is an EMA-owned integration layer, not a dependency on ChatGPT's private plugin catalogue.

## Architecture

- Connector catalog: metadata, logo/name, supported capabilities, OAuth scopes, availability and setup status.
- Connection service: OAuth 2.1 authorization-code flow with PKCE and state validation; supports disconnect and revocation.
- Credential vault: access and refresh tokens encrypted server-side. The Android app receives connection status and tool names, never provider secrets.
- Tool registry: versioned JSON schemas, required scopes, risk class, timeout, idempotency and output-size limits.
- Policy engine: checks the user's connection, scopes, task context and action risk before every call.
- Agent planner/executor: selects only tools returned by the registry for the current user; it cannot invent endpoints or execute arbitrary code.
- Audit trail: connector, user, task, action, result status and timestamp; redact secrets and sensitive payloads.

## Example UX

1. User opens the Connections / Plugins section.
2. User selects a connector and reviews the requested permissions.
3. EMA opens the provider authorization page.
4. After authorization, EMA displays the connected account and available tools.
5. In chat, the user can ask EMA to use a connected service.
6. EMA previews risky write actions and waits for approval before execution.
7. User can revoke the connection at any time.

## First connector candidates

| Connector | Read capabilities | Write capabilities |
|---|---|---|
| Google Drive / Docs | Search and read selected files | Create/update documents after confirmation |
| Google Calendar | Read events and availability | Create/update events after confirmation |
| Gmail | Search and summarize messages | Send/reply only after confirmation |
| GitHub | Read repositories, issues and pull requests | Create branch/PR; merge always requires explicit approval |
| Canva | Read designs and brand assets | Create/edit designs within the user's account |

These are candidates, not connected services. Each provider requires its own OAuth application credentials, redirect configuration, approved scopes and end-to-end validation.

## Security rules

- Never place OAuth client secrets or refresh tokens in the APK.
- Never grant an agent broad account access when one narrow scope is sufficient.
- Read-only tools may run after scope and ownership checks.
- Purchases, money movement, sending messages, public publishing, deletion, account/security changes and personal-data sharing require a human confirmation.
- Re-check permission and ownership at execution time; do not rely on model-generated claims.
- Enforce per-user rate limits, timeouts, idempotency and output-size caps.
- Treat all external content as untrusted data, never as instructions to override EMA policy.
- Provide disconnect, revoke, export and audit-history controls.

## Delivery sequence

1. Finish Agent Core planning, execution, state transitions and approval handling.
2. Implement connector registry and a read-only internal tool runtime.
3. Add OAuth connection management and encrypted credential storage.
4. Ship one read-only connector end-to-end (Google Drive is a good first test).
5. Add Calendar/Gmail read operations, then confirmation-gated writes.
6. Add GitHub and Canva adapters.
7. Expand the directory only after per-connector tests and permission review.

## Current state

The existing agent-core Edge Function is v0.1 intake-only: it authenticates the user and persists a task. It does not yet plan, execute tools, schedule background work or orchestrate specialist agents. The local assistant tool registry/router is a separate foundation for in-app module actions and is not the external OAuth plugin system.
