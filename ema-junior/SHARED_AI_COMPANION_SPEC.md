# EMA Junior — Shared AI Community Companion

Status: implementation specification committed; provider call, database worker, and Android integration are NOT yet deployed. Audience: ages 10–15.

## Product behavior

The main community timeline is a shared room, not separate private AI chats. Children can publish approved posts and reply to one another. A single clearly identified account, «ایما جونیور», participates as the community AI companion.

- Every newly approved child post is eligible for one contextual AI reply. The reply should address the author by their chosen display name and respond to the actual point, not use a generic compliment.
- The AI may also reply to a comment when it adds useful value, but it must not reply to its own comments or create endless AI-to-AI threads.
- The AI can ask a thoughtful follow-up question, suggest a safe activity, explain a concept, or gently disagree with reasons. It must not flatter every post or pretend to have human feelings or be a child.
- Children can reply to the author, other children, and the EMA companion. Replies are threaded under the original post and appear in the same chronological community stream.
- The AI identity is visibly labelled «هوش مصنوعی ایما»; never impersonate a child or send messages under a child's account.
- The AI does not initiate private messages to children. It responds in public, moderated threads only.

## Trigger and moderation sequence

1. Child submits a post/comment.
2. Existing server-side submission pipeline validates account status, verified email, guardian approval, rate limits and personal-contact-data restrictions.
3. Content enters moderation. Pending/rejected content is not visible to other children and is never sent to the conversational model for a public reply.
4. Only after a post/comment is approved and visible, enqueue one AI-reply job with an idempotency key (content kind + content UUID + prompt version).
5. Build a minimal prompt: approved text, parent post/thread context needed to understand it, safe display name if appropriate, and recent relevant approved turns only. Never send email, birth year, city, school, avatar metadata, guardian data, private messages, access tokens, or precise location.
6. Run the model using a server-side provider adapter and a strict child-safety system prompt. Validate output length, language, tone and safety. Run a second moderation check on generated output before publication.
7. Publish the response as a system-owned AI comment/message with explicit `author_kind='assistant'`, model/provider metadata, and a link to the triggering content. Never spoof a human author.
8. If the provider is unavailable, rate-limited or returns unsafe/invalid output, do not publish a canned fake response. Mark the job deferred/failed and retry with bounded backoff or leave it for a later batch. Human conversation continues normally.

## Safety requirements

- AI is a supportive facilitator, not a therapist, doctor, parent, authority figure or secret friend. It must encourage children to involve a trusted adult for serious, risky or distressing situations.
- No sexual content, grooming, requests for contact details, off-platform contact, secrets, self-harm instructions, dangerous challenges, bullying, hate, threats, or personal data disclosure.
- For self-harm, abuse, exploitation, immediate danger or serious distress: stop casual banter, respond supportively, encourage contacting a trusted adult/local emergency help, and route the item through the existing safety escalation workflow. Do not promise confidentiality.
- Avoid diagnosing children or inferring age, gender, identity, location, family circumstances or mental state.
- Do not expose one child's private conversation or account details to another child. The shared room only supplies approved public content.
- AI output must pass the same moderation and reporting controls as user content; children and guardians can report it. Staff can disable the AI companion globally or per room.
- Keep an auditable record of prompt version, provider/model, job status, moderation decision and timestamps. Apply short retention to raw prompt payloads and do not store provider request bodies unnecessarily.

## Free API provider candidate

First candidate for a controlled pilot: Groq Cloud Free tier, using its OpenAI-compatible Chat Completions API. Official docs currently show Free-plan limits per model (for example 10 requests/minute and 100 requests/day for several text models; exact limits vary by model and account). This is not a guaranteed production capacity. On HTTP 429/5xx, respect `retry-after`, use exponential backoff and bounded retries. Do not create retry storms.

- API docs: https://console.groq.com/docs/text-chat
- Free-tier limits: https://console.groq.com/docs/rate-limits
- Data retention: https://console.groq.com/docs/your-data
- Security/key handling: https://console.groq.com/docs/production-readiness/security-onboarding

Groq says inference inputs/outputs are not retained by default, but may be temporarily logged for reliability/abuse investigations for up to 30 days unless Zero Data Retention is enabled. Data-location and account settings must be checked before production. Because this app serves minors, legal/terms review and guardian-facing transparency are mandatory before sending children's content to any third-party model.

OpenRouter free models are a fallback candidate for experiments only: official docs describe 50 requests/day on a free account and 20 requests/minute for `:free` models (limits may increase after purchases). Free endpoints can be busy or change. Do not assume a stable free service or send children's content until the exact provider/model data policy and age-related terms are reviewed.

- https://openrouter.ai/collections/free-models/
- https://openrouter.ai/docs/faq

## Architecture

- All provider calls run from a Supabase Edge Function or trusted server worker. Never put API keys in the Android APK, client config, public GitHub repository, or app logs.
- Provider secret is stored as a Supabase function secret (e.g. GROQ_API_KEY), never in a database row readable by clients.
- Use a provider-neutral interface so the model can be switched without changing Android code.
- Suggested server components: `junior-ai-reply-enqueue` (trusted trigger after approval), `junior-ai-reply-worker` (process one queued job), `junior-ai-reply-moderate` (safety validation), and an append-only assistant author identity. Do not call the LLM synchronously from the Android client.
- Enforce one reply per content item by unique idempotency key. Add per-user, per-room and global daily quotas; prioritize a fair distribution rather than allowing one child to consume the shared pool.
- Initial pilot budget: maximum 30 AI replies/day globally, maximum 3 per child/day, maximum 1 reply per post/comment, short context window, output cap around 100 Persian words. Tune only after observing quality and provider quotas.
- For a room with many children, AI replies should be queued and staggered; no need to answer ten posts simultaneously. The feed should show «ایما داره فکر می‌کنه…» only for a short time and never block human posting.
- Realtime UI updates use the existing Supabase feed/comment path; paginate history and avoid duplicate events.

## Database additions (to implement in a separate reviewed migration)

- `ai_reply_jobs`: id, content_kind, content_id, room_id, status (queued/processing/published/deferred/failed/blocked), idempotency_key unique, attempt_count, next_attempt_at, created_at, updated_at, error_code (non-sensitive).
- `assistant_identities`: stable system identity and display label; not a child profile and not linked to auth users.
- Extend comment/message author representation with a constrained author_kind enum or dedicated system author field. Do not fake an auth user UUID for the assistant.
- `ai_reply_audit`: job_id, provider, model, prompt_version, moderation_decision, published_content_id, created_at; avoid raw prompt and response duplication.
- Worker-only writes; clients may read published assistant comments through the same safe feed policy. RLS stays enabled; no broad client write policy.

## Acceptance tests

- One approved post from each of three different children gets one relevant, individually addressed AI response; pending/rejected posts get none.
- Children can reply to each other and to the AI; comments are threaded under the correct post and appear in realtime.
- AI never replies to itself, duplicates a response, or starts an unbounded thread.
- Ten simultaneous posts queue fairly; no more than configured global/per-child quotas are exceeded.
- Simulated 429/5xx results in bounded backoff and no duplicate messages or false success indicators.
- AI output containing unsafe content is blocked before publication and recorded for review.
- The provider receives only the minimum approved public text/context; no profile identifiers or sensitive child data.
- No provider secret exists in APK, Git history, or client logs.
- If AI is offline or the daily quota is exhausted, children can still talk to one another and the UI clearly indicates the companion is temporarily unavailable.
