# EMA Communication Hub — implementation foundation

This is an additive foundation for official WhatsApp Business Platform and Instagram Professional messaging.

## Implemented in this change
- Dedicated Meta webhook Edge Function named ema-channel-webhook.
- Meta GET verification handshake using EMA_META_VERIFY_TOKEN.
- POST signature verification using EMA_META_APP_SECRET and X-Hub-Signature-256.
- Idempotent webhook event storage.
- Normalized inbound WhatsApp text/media and Instagram message records.
- Private database tables with RLS enabled and no client table grants.
- Provider credentials are never stored in Android or these tables.

## Not yet live
- No Meta app has been authorized for the owner's accounts.
- No WhatsApp or Instagram access tokens are configured in Supabase secrets.
- Outbound sending, automatic AI reply orchestration, human handoff UI, and Android Plugin Center UI remain follow-on implementation.
- WhatsApp app/API coexistence depends on Meta account eligibility and must be verified before touching the current phone number.
- Instagram messaging requires a supported Professional account, permissions, webhook subscriptions, and any applicable Meta review.

## Deployment contract
Deploy supabase/functions/ema-channel-webhook/index.ts as ema-channel-webhook with verify_jwt=false because Meta webhooks are authenticated by HMAC signature, not Supabase JWT. Configure secrets only after Meta app ownership and webhook setup are approved:
- EMA_META_APP_SECRET
- EMA_META_VERIFY_TOKEN

Do not add WhatsApp/Instagram tokens to the APK, Git, SQL rows, chat messages, or logs.

## Production gates
1. Apply migration 20261217190500_ema_communication_hub.sql.
2. Deploy the Edge Function and set secrets.
3. Complete Meta account authorization and webhook subscriptions.
4. Verify webhook signatures and idempotency with Meta test events.
5. Implement outbound provider adapters and AI response policy.
6. Build/install Android UI and perform real-device end-to-end tests.
