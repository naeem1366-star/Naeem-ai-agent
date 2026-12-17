# EMA Original — FastStream 151

Status: User-confirmed primary/original baseline
Recorded: 2026-12-17
Purpose: Preserve the exact known-good EMA Android baseline. Future work should branch from this snapshot and must not silently change its chat behavior.

## Immutable source reference
- Repository: naeem1366-star/Naeem-ai-agent
- Release branch commit: 42a860b90ed02f8300ec6b4ea223ca4d5a98a96a
- Snapshot branch: stable/ema-original-faststream-151
- GitHub release: https://github.com/naeem1366-star/Naeem-ai-agent/releases/tag/ema-android-151-EMA-COMMAND-CENTER-signed-42a860b
- APK asset: EMA-Android.apk
- APK size: 49,030,127 bytes
- SHA-256: 671a44834fc7fccfec92fe3378b60c4489c5f0d6a9ccbcf616711f995f827a75
- Download: https://github.com/naeem1366-star/Naeem-ai-agent/releases/download/ema-android-151-EMA-COMMAND-CENTER-signed-42a860b/EMA-Android.apk

## Preserved behavior and configuration
- Main Android chat: stream responses incrementally (SSE); do not wait for the full answer before displaying text.
- Free automatic chat routing: Groq primary; verified-free Experiential fallback; verified-free OpenRouter fallback.
- Do not route automatic free chat through Gisoo. Keep manually selected paid Gisoo route separate.
- Keep cloud profile, memory, and learning synchronization off the main response critical path; refresh asynchronously.
- Keep cached cloud memory and learning context available to the prompt without a blocking network wait.
- Keep recent conversation context loading asynchronous and cached per conversation.
- No intentional response delay.
- Scope of this baseline: ordinary Android main/home chat. Do not modify agent/smart-office behavior as part of this baseline.

## Change-control rule
Treat this snapshot as the known-good original. Make future experiments on separate branches. Promote a change to the primary release only after build verification and user confirmation. Never overwrite this snapshot.
