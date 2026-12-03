# Z.ai Standard API provider

EMA supports Z.ai's standard model API through its OpenAI-compatible Chat Completions endpoint.

## Supabase Edge Function secrets

Set these secrets in the Supabase project used by EMA:

- `ZAI_API_KEY`: the full standard API key copied from the Z.ai API Keys page. Never commit it or put it in the Android app.
- `ZAI_CHAT_ENABLED`: set to `true` only after checking the account's billing/usage bundle and explicitly deciding to enable Z.ai as a chat fallback.
- `ZAI_CHAT_MODEL`: optional; defaults to `glm-5.4`.

The provider uses `https://api.z.ai/api/paas/v4` and the OpenAI-compatible `/chat/completions` route.

## Billing and routing safety

Z.ai standard API calls may consume usage bundles or account balance. The provider is therefore disabled unless `ZAI_CHAT_ENABLED=true`; adding the API key alone does not activate it. When enabled, it is appended after the existing Gemini, Groq, GapGPT and NetArz chat providers and is attempted only when the preceding provider returns a retryable failure. Authentication, model, permission and credit errors do not trigger a silent provider switch.

This integration is for text chat only. It does not route image generation, speech generation, paid wallet-billed chat, or Gemini Live through Z.ai.

## Activation checklist

1. Add the full standard key as the Supabase Edge Function secret `ZAI_API_KEY`.
2. Confirm the Z.ai account has the intended standard API entitlement, usage bundle or balance.
3. Set `ZAI_CHAT_ENABLED=true` and optionally `ZAI_CHAT_MODEL=glm-5.4`.
4. Deploy the updated `smooth-service` Edge Function.
5. Test one short Persian chat request and inspect provider logs and Z.ai usage/billing.
6. If the test fails or unexpected charges occur, set `ZAI_CHAT_ENABLED=false` immediately.

Do not use a Coding Plan key with the standard endpoint. Coding Plan keys and standard API keys are separate products.
