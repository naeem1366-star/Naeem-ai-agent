# EMA AI Debate Room — implementation contract

Status: approved product behavior for the EMA Android workspace. This document is a specification, not a claim that the debate runtime is already deployed.

## User experience

Add a first-class "اتاق مناظره" workspace view. A debate is a structured, readable exchange between two independently selected models from EMA's configured API/model catalog.

The room must show:
- Two opposing workstations facing each other, each with the real provider mark, provider name, and exact model ID/name.
- A chronological transcript. Every turn is attributed to its speaker and shows the complete user-visible answer, not hidden chain-of-thought.
- Separate actions for opening a debate, asking both models to respond, continuing a rebuttal round, pausing, and ending the debate.
- A compact status for each participant: waiting, responding, completed, failed, or unavailable.
- A final moderator summary with agreements, disagreements, evidence/caveats, and unresolved questions.
- A visible activity connector between desks only while a real turn is being processed.
- Android system-bar and navigation-bar insets respected; the bottom composer/actions must remain reachable above system navigation.

## Debate protocol

1. User supplies a question or proposition and chooses two distinct model entries from the models actually configured in EMA.
2. Round 1: both models independently answer the same prompt without seeing the other's answer.
3. Round 2+: each model receives the opponent's user-visible prior answer and is asked to identify valid points, challenge unsupported claims, and revise or defend its position.
4. The moderator produces a synthesis only after the configured round limit or user ends the debate.
5. The system must not invent a provider/model, silently replace a failed model, or label a fallback response as the originally selected model. Any fallback requires a visible notice and user policy.
6. Model responses are user-visible content. Never expose private chain-of-thought, hidden prompts, API keys, or internal credentials. Ask for concise reasons, claims, citations/evidence where available, and uncertainty instead.

## Runtime and data requirements

- Use the existing EMA provider/model catalog and capability metadata. Do not hardcode a vendor list as the source of truth.
- Require two distinct selectable model IDs. Filter by chat capability and current configured/available status.
- Keep provider credentials server-side. The Android app must never send provider secrets or service-role credentials.
- Persist debate session metadata and each visible turn under the authenticated user. Enforce ownership in the server function and database policies.
- Store provider/model identifiers, turn index, role, visible content, status, timestamps, and safe error codes. Never store secrets.
- Support retry of a failed turn without duplicating successful turns; use idempotency keys.
- Enforce per-session turn limits, request size limits, timeout limits, and existing account quota policy.
- Record actual provider/model used for every response. If providers are configured only as a primary/secondary pair, present only those verified choices until a real catalog-backed server route exists.
- Do not display fake live activity, sample dialogue, or simulated progress as real model communication.

## Acceptance tests

1. The user can select two different models from the current EMA catalog.
2. Both first-round answers are generated independently from the same prompt.
3. Rebuttal turns include the opponent's previous visible response.
4. Transcript order and speaker identity remain correct after refresh/reopen.
5. Failed/unavailable model turns are shown as failures; the other model's response is retained.
6. Final summary distinguishes agreement, disagreement, and unresolved claims.
7. No hidden chain-of-thought or credentials appear in the transcript or logs.
8. The debate composer, send, retry, and finish controls remain visible and tappable on small Android screens with gesture and three-button navigation.
9. Existing AgentScreen, chat, attachments, media generation, and workspace memory remain unaffected.

## Delivery rule

The feature is not complete when only the room UI exists. It is complete only after the authenticated server route, persistence, real two-model exchange, transcript reload, and Android runtime tests all pass. Until then, label any UI-only portion as preview and do not claim that a real debate has run.
