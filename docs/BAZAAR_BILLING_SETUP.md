# EMA — Cafe Bazaar in-app billing setup

Target application:
- Android package: com.naeem.ai
- Current baseline: Finishing 1 / versionCode 168
- Provider: Cafe Bazaar only (Myket is out of scope for this release)

## Intended purchase flow
1. The signed-in EMA user selects a credit pack or subscription in the existing EMA wallet.
2. EMA starts the matching Cafe Bazaar product purchase using the official Bazaar billing client/API.
3. The app sends the purchase token/order data to the EMA backend.
4. The backend verifies the purchase with Cafe Bazaar's official verification API before granting anything.
5. The backend grants the matching EMA wallet entitlement exactly once (idempotent order handling).
6. The app refreshes the wallet from the backend and shows the confirmed result.

Never grant credits solely because the client reports a successful callback. Never put Bazaar private credentials or backend service-role keys in the APK or repository.

## Values to collect from the developer console
- Bazaar app public RSA key (public key only; do not send private signing material).
- Product IDs exactly as created in the Bazaar console.
- Product type for each item (consumable credit pack or subscription/non-consumable entitlement as supported by Bazaar).
- Product prices and display titles.
- Any Bazaar API client credentials required for server-side purchase verification; these belong in backend secret storage, never in Android resources or source control.

## Proposed product mapping (IDs/prices intentionally unset)
| EMA entitlement | Bazaar product ID | Bazaar price | Notes |
|---|---|---:|---|
| Credit pack — small | TO_BE_DEFINED | TO_BE_DEFINED | Consumable; grant the configured EMA credit amount once |
| Credit pack — medium | TO_BE_DEFINED | TO_BE_DEFINED | Consumable; grant the configured EMA credit amount once |
| Credit pack — large | TO_BE_DEFINED | TO_BE_DEFINED | Consumable; grant the configured EMA credit amount once |
| EMA subscription | TO_BE_DEFINED | TO_BE_DEFINED | Define exact duration/renewal behavior before enabling |

Do not create these placeholder IDs in production. Replace them only after the actual products are created in Bazaar.

## Implementation checklist
- [ ] Confirm the current official Bazaar Android billing SDK/API and supported Android integration instructions.
- [ ] Add the official dependency/repository and required manifest permission/service integration.
- [ ] Keep billing behind a Bazaar-specific billing adapter; do not alter AI provider connections.
- [ ] Add the public RSA key through a safe build/runtime configuration mechanism after it is obtained.
- [ ] Add server-side purchase verification using Bazaar's current official API.
- [ ] Add a database ledger with unique Bazaar purchase/order/token constraints to prevent duplicate grants.
- [ ] Map verified product IDs to server-controlled credit amounts/subscription entitlements.
- [ ] Handle pending, cancelled, failed, already-owned, refunded/revoked, and restored purchases.
- [ ] Acknowledge/consume purchases only in the order required by Bazaar's current API, after successful verification and entitlement grant.
- [ ] Add admin visibility for transaction status and reconciliation, not manual approval of ordinary successful purchases.
- [ ] Test with Bazaar test accounts/test products before release.
- [ ] Build, sign, install, and verify a new APK before submitting a release.

## Security and operational rules
- The Bazaar customer payment and EMA's upstream AI-provider balance are separate financial flows. Bazaar pays the developer under its own settlement rules; it is not a prepaid wallet that the developer tops up for customer purchases.
- EMA's upstream provider balances (if any) remain an operational cost managed separately.
- A successful client callback is not authoritative. Backend verification is required before crediting.
- The backend must enforce idempotency so a purchase cannot be granted twice.
- Never commit RSA private keys, API client secrets, Supabase service-role keys, or signing keystores.
- Do not delay a verified purchase for an arbitrary 30-minute manual funding window. If EMA cannot fulfill a paid entitlement, use a clear pending/refund/support state consistent with Bazaar policy.

## Current status
This document is preparation only. It does not claim that billing has been implemented or tested. No Bazaar public key, product IDs, prices, or server credentials have been inserted yet.
