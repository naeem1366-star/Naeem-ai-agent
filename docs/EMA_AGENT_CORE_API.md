# EMA Agent Core API — v0.1 intake

Function: `agent-core`
Base URL: `https://<project>.supabase.co/functions/v1/agent-core`
Authentication: Supabase user access token in `Authorization: Bearer <access-token>`.

## Create a durable task

`POST /functions/v1/agent-core`

Headers:
- `Authorization: Bearer <access-token>`
- `Content-Type: application/json`
- Optional `Idempotency-Key: <opaque-client-generated-key>`

Body:
```json
{
  "title": "Prepare a competitor research brief",
  "goal": "Research the market, compare five competitors and produce a cited report.",
  "autonomy_mode": "autonomous",
  "scope": "all"
}
```

Success: HTTP 202. The response means the task was accepted and persisted, not that it has been planned or completed. Current engine marker is `stage: intake_only`.

Validation:
- title: 1–180 characters
- goal: 1–8000 characters
- autonomy_mode: `autonomous` or `supervised` (defaults to autonomous)
- scope: optional string (defaults to `all`)
- Idempotency key: optional, max 120 characters

## List tasks

`GET /functions/v1/agent-core?limit=20`

Limit is clamped to 1–50. Results are restricted to the authenticated user.

## Current limitations

- This endpoint is task intake only; it does not yet invoke a model, create a plan, run tools, schedule workers or write durable memory.
- Apply `supabase/migrations/202612030001_agent_foundation.sql` before deploying this function.
- Deploy the Edge Function separately; a Git commit does not deploy Supabase.
- The service-role key must remain in Supabase secrets and must never be embedded in the Android app.
- A later executor must own all state transitions. Client RLS intentionally prevents direct task status updates.
- Approval decisions and task cancellation will receive dedicated authenticated endpoints in the policy/runtime phase.
