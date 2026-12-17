# EMA Communication Hub API contract (foundation)

Webhook URL: https://<project>.supabase.co/functions/v1/ema-channel-webhook

## Meta webhook
- GET verifies hub.mode=subscribe, hub.verify_token, and returns hub.challenge.
- POST requires valid X-Hub-Signature-256 HMAC-SHA256 using EMA_META_APP_SECRET.
- Incoming events are stored idempotently in ema_channel_webhook_events.
- WhatsApp message events are normalized into ema_channel_messages.
- Instagram message events are normalized when the webhook payload includes message.mid.

## Security
- No service-role key or provider token is shipped to Android.
- Raw event payloads are accessible only to the backend service role.
- Signature comparison is constant-time.
- Duplicate event IDs are ignored by unique constraints.
- This foundation does not send automated replies yet. It must not be presented as a live bot until outbound adapters, AI policy, account authorization, and end-to-end tests are complete.
