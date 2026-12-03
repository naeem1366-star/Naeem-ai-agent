# Z.ai Standard API provider

EMA supports Z.ai's standard model API through its OpenAI-compatible Chat Completions endpoint.

## Supabase Edge Function secrets

Set these secrets in the Supabase project used by EMA:

- `ZAI_API_KEY`: the only required secret. Add the full standard API key copied from the Z.ai API Keys page. Never commit it or put it in the Android app.

No other secret is required. The model defaults internally to `glm-5.4`. To explicitly disable Z.ai later, optionally set `ZAI_CHAT_ENABLED=false`.

The provider uses `https://api.z.ai/api/paas/v4` and the OpenAI-compatible `/chat/completions` route.

## Billing and routing safety

Z.ai standard API calls may consume usage bundles or account balance. The provider is activated when the full `ZAI_API_KEY` secret is present; adding this key is the explicit activation step. To disable it, set `ZAI_CHAT_ENABLED=false`. When enabled, it is appended after the existing Gemini, Groq, GapGPT and NetArz chat providers and is attempted only when the preceding provider returns a retryable failure. Authentication, model, permission and credit errors do not trigger a silent provider switch.

This integration is for text chat only. It does not route image generation, speech generation, paid wallet-billed chat, or Gemini Live through Z.ai.

## Activation checklist

1. Confirm the Z.ai account has the intended standard API entitlement, usage bundle or balance.
2. Add only the full standard key as the Supabase Edge Function secret `ZAI_API_KEY`.
3. Deploy the updated `smooth-service` Edge Function.
4. Test one short Persian chat request and inspect provider logs and Z.ai usage/billing.
5. If the test fails or unexpected charges occur, set `ZAI_CHAT_ENABLED=false` immediately.

Do not use a Coding Plan key with the standard endpoint. Coding Plan keys and standard API keys are separate products.
