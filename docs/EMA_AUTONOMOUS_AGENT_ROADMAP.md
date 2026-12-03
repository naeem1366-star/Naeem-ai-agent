# EMA Autonomous Agent Ecosystem

Status: implementation baseline for the EMA 55 release line.
Product direction: autonomous execution across all EMA domains, with policy-enforced boundaries.
Gemini Live is explicitly deferred to a post-release milestone and is not part of this release scope.

## Operating principles

1. One orchestration core; specialist agents are capabilities, not independent apps.
2. Server-side execution. The Android app is the control surface, not the trusted execution environment.
3. Durable tasks: every task has a state, plan, step history, timestamps, retry metadata and audit events.
4. Least privilege: tools receive scoped capabilities for one task; no agent receives blanket credentials.
5. Autonomy by default for reversible, low-risk actions. Approval gates for external, destructive, financial, identity, privacy or public actions.
6. No silent failure: retry only transient errors, cap retries, preserve checkpoints and report outcomes.
7. User-owned memory: explicit provenance, visibility, correction and deletion.
8. Provider-agnostic model routing: select models by capability, latency, cost and availability.
9. Never claim completion without a verified tool result.
10. Every phase ships behind a feature flag and has rollback instructions.

## Target architecture

- EMA Core: authenticated API boundary and orchestration coordinator.
- Planner: converts an outcome into typed, bounded steps and dependencies.
- Policy Engine: classifies risk and evaluates permissions before tool execution.
- Memory Service: retrieves and writes user-scoped facts with provenance and retention.
- Agent Registry: versioned specialist definitions, capabilities and allowed tools.
- Tool Runtime: schema-validated adapters with timeouts, idempotency keys and output limits.
- Evaluator: validates step outputs against explicit acceptance criteria.
- Scheduler/Worker: resumes queued and retryable tasks without relying on an open Android screen.
- Android Control Surface: task creation, live status, approvals, stop/resume and audit history.

## Phased implementation

### P0 — Release stabilization (current)
- Keep Gemini Live out of the release UI and release acceptance criteria.
- Preserve the existing text chat, media and account flows.
- Verify Android tests/build, APK artifact, version metadata and signing separately.
- Do not deploy experimental Edge Function changes as part of Android release without server-side validation.

### P1 — Agent foundation
- Add user-scoped task, step, run, event and approval persistence.
- Define stable task state machine: queued -> planning -> ready -> running -> waiting_approval -> succeeded/failed/cancelled.
- Add idempotency, bounded retries, lease/heartbeat and cancellation semantics.
- Add an authenticated task API; no model-generated SQL or arbitrary URL execution.

### P2 — Planner and evaluator
- Use structured JSON plans validated against a strict schema.
- Enforce step count, depth, time, token and cost budgets.
- Require explicit success criteria and dependency graph.
- Validate outputs and detect incomplete/contradictory results.

### P3 — Memory and Digital DNA
- Store facts with source, confidence, created/updated timestamps and sensitivity class.
- Separate episodic task history from durable user facts.
- Add user controls for inspect, correct, export and delete.
- Never infer sensitive attributes or use them for unrelated tasks.

### P4 — Tool runtime and policy
- Register tools with JSON schemas, scopes, risk class and timeout.
- Start with read-only tools, then reversible writes.
- Approval required for money movement, purchases, sending messages, publishing, deleting, account/security changes and sharing personal data.
- Use server-held secrets, per-user authorization and audit logs.

### P5 — Specialist agents
- Research, Creative, Business and Personal/Life first.
- Add Health, Finance, Travel, Learning and Social only after domain-specific permissions and evaluations exist.
- Specialists return structured plans/results; the core owns execution and memory.

### P6 — Background autonomy
- Durable queue/worker, scheduled tasks, resumable execution and bounded retries.
- User-visible notifications and pause/stop controls.
- Rate limits, per-user budgets, circuit breakers and provider fallback.

### P7 — Multi-agent collaboration
- Shared task graph, explicit handoffs and typed artifacts.
- Independent evaluator/reviewer for high-impact outputs.
- Prevent agent loops with depth, budget and cycle limits.

### Post-release — Gemini Live
- Revisit realtime voice only after release stabilization and separate device/API validation.
- Do not make Gemini Live a dependency of the Agent Engine.

## Release gates

- Unit and integration tests pass.
- RLS tests prove cross-user isolation.
- All tool calls are authenticated, scoped and audited.
- Approval gates cannot be bypassed by model output.
- Task cancellation and retry tests pass.
- No secrets in APK, logs or client-visible responses.
- APK signing, install/upgrade and smoke tests verified on a real device.
- Supabase migrations and Edge Functions deployed independently and verified.

## Immediate implementation sequence

1. Keep Gemini Live hidden in the release build.
2. Add the database migration and typed task API.
3. Add repository/client models and a minimal task dashboard.
4. Add planner/evaluator with strict schemas.
5. Add read-only tools, then gated write tools.
6. Add memory and specialist routing.


## New workstream — EMA Connectors / Plugin Directory

EMA should own its connector layer rather than depend on ChatGPT's private plugin ecosystem. Each integration is an adapter registered with a strict tool schema. The agent sees only the approved tools and scopes for the current user.

Initial connector candidates (not yet connected):
- Google Drive / Docs: search, read and summarize user-selected documents.
- Google Calendar: read availability and create events only after confirmation.
- Gmail: search and summarize mail; sending requires a confirmation preview.
- GitHub: inspect repositories/issues and create branches or PRs with explicit authorization.
- Canva: create and edit designs after the user connects a Canva account.

Connector lifecycle:
1. Discover the connector and review its permissions.
2. Start OAuth 2.1 authorization with state + PKCE.
3. Store access/refresh tokens encrypted on the server; never in the APK or logs.
4. Bind the connection to one EMA user and list only its granted tools.
5. The planner requests a tool; policy checks scope and risk.
6. Read-only calls run after validation; write/public/financial actions require explicit confirmation.
7. Record an audit event and return a typed result to the planner.
8. Disconnect revokes or deletes the token and invalidates the connector session.

No third-party connector is live until its OAuth client credentials, redirect URI, scopes, provider terms and end-to-end tests are configured.
