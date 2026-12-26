# EMA Junior — Shared AI Community Companion

Status: refined batching specification committed; provider call, database worker, approved-comment pipeline, and Android integration are NOT yet deployed. Audience: ages 10–15.

## Product behavior

The main community timeline is a shared room, not separate private AI chats. Children can publish approved posts and reply to one another. A single clearly identified account, «ایما جونیور», participates as the community AI companion.

- The AI is NOT an auto-responder. Approval makes a post eligible for consideration, not guaranteed a reply.
- Batch-first policy: collect 3–4 newly approved public items or wait for a 2–3 minute quiet window, whichever happens first. Evaluate the batch together; never launch one model request per incoming post.
- Publish at most ONE AI reply per batch. If several items are unrelated, select only the single highest-value item; do not combine unrelated topics in one reply. If several items share a topic or belong to one thread, the AI may write one concise response that naturally acknowledges up to 2–3 relevant contributors.
- Skip greetings, emoji-only messages, simple acknowledgements, repeated points, low-context chatter, and items already answered well by peers. Prioritize direct unanswered questions, clear misconceptions, constructive debate, requests for explanation, and conversations where a short factual contribution will genuinely help.
- Use a relevance gate: if confidence that a response adds value is below the configured threshold, publish nothing. Silence is an acceptable and preferred outcome over filler.
- Apply a 90-second minimum gap between published AI replies, a global daily cap of 30, and a per-child cap of 2 AI-initiated replies per rolling 24 hours in the first pilot. A child may still reply to the AI; that alone does not trigger another AI response.
- Version 1 responds only to selected approved top-level posts. Do not trigger on every comment. Comment-thread participation is a later phase, after a secure comment submission and moderation pipeline exists; then evaluate a whole thread after 3–4 new approved human comments and publish at most one reply to that thread.
- The reply should address the author by their chosen display name when relevant and respond to the actual point, not use a generic compliment.
- The AI can ask a thoughtful follow-up question, suggest a safe activity, explain a concept, or gently disagree with reasons. It must not flatter every post or pretend to have human feelings or be a child.
- Children can reply to the author, other children, and the EMA companion. Replies are threaded under the original post and appear in the same chronological community stream.
- The AI identity is visibly labelled «هوش مصنوعی ایما»; never impersonate a child or send messages under a child's account.
- The AI does not initiate private messages to children. It responds in public, moderated threads only.

## Trigger and moderation sequence

1. Child submits a post/comment.
2. Existing server-side submission pipeline validates account status, verified email, guardian approval, rate limits and personal-contact-data restrictions.
3. Content enters moderation. Pending/rejected content is not visible to other children and is never sent to the conversational model for a public reply.
4. Only after a post is approved and visible, mark it as a candidate for the next batch. A scheduler/worker claims a bounded batch, deduplicates it, and creates one batch decision job with an idempotency key (batch window + prompt/policy version). Do not enqueue a separate model call for every post. In version 1, comments are not AI triggers.
5. Build a minimal prompt: approved text, parent post/thread context needed to understand it, safe display name if appropriate, and recent relevant approved turns only. Never send email, birth year, city, school, avatar metadata, guardian data, private messages, access tokens, or precise location.
6. Run the model using a server-side provider adapter and a strict child-safety system prompt. Validate output length, language, tone and safety. Run a second moderation check on generated output before publication.
7. Publish at most one response for the selected post as a system-owned AI comment with explicit `author_kind='assistant'`, model/provider metadata, and a link to the triggering content. Never spoof a human author. If the schema cannot safely represent a system author, do not publish until the schema is migrated.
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
- Suggested server components: `junior-ai-batch-scheduler` (collect approved candidates), `junior-ai-batch-worker` (score a batch and select zero or one response), `junior-ai-output-moderate` (safety validation), and a system-owned assistant identity. Do not call the LLM synchronously from Android.
- Enforce one response per batch and one response per selected post using unique idempotency keys. Add per-child and global rolling quotas and fair rotation so one active child cannot consume the shared pool.
- Initial pilot budget: maximum 30 AI replies/day globally, maximum 2 AI-initiated replies per child per rolling 24 hours, minimum 90 seconds between published replies, one reply per batch, output cap around 90 Persian words. Tune only after observing quality and provider quotas.
- Batch trigger: process when 3–4 new approved posts are waiting, or after 2–3 minutes if the room is quiet. Add small randomized jitter to avoid synchronized bursts. If there are no valuable candidates, close the batch with `no_reply` and do not call the provider again for those same items.
- The feed may show a small «ایما داره فکر می‌کنه…» indicator only after a batch is claimed; never show one for every post, never block human posting, and clear it on no-reply, failure, or timeout.
- Realtime UI updates use the existing Supabase feed/comment path; paginate history and avoid duplicate events.

## Database additions (to implement in a separate reviewed migration)

- `ai_reply_batches`: id, status (collecting/processing/published/no_reply/deferred/failed/blocked), candidate_count, selected_post_id nullable, idempotency_key unique, prompt_version, attempt_count, next_attempt_at, created_at, updated_at, error_code (non-sensitive).
- `ai_reply_batch_items`: batch_id, post_id, decision (candidate/selected/skipped), skip_reason_code, unique (batch_id, post_id).
- `ai_reply_jobs` may be retained as a worker queue, but jobs represent batches, not one model call per post.
- `assistant_identities`: stable system identity and display label; not a child profile and not linked to auth users.
- Extend comment/message author representation with a constrained author_kind enum or dedicated system author field. Do not fake an auth user UUID for the assistant.
- `ai_reply_audit`: job_id, provider, model, prompt_version, moderation_decision, published_content_id, created_at; avoid raw prompt and response duplication.
- Worker-only writes; clients may read published assistant comments through the same safe feed policy. RLS stays enabled; no broad client write policy.

## Acceptance tests

- Four approved posts arriving close together produce at most one AI response after batch evaluation, not four replies; pending/rejected posts get none.
- A batch containing only greetings, emojis, repeated points or already-answered questions produces no AI post.
- A batch with unrelated topics selects at most one topic and never mixes unrelated children/topics into one confusing reply.
- A batch with several messages on one shared topic may produce one concise response acknowledging no more than 2–3 relevant contributors.
- A busy room cannot exceed the 90-second gap, 30/day global cap or 2/day per-child cap; a child replying to the AI does not itself trigger another response.
- Comments do not trigger AI in version 1; later thread-level replies happen only after a secure comment moderation pipeline exists.
- Children can reply to each other and to the AI; comments are threaded under the correct post and appear in realtime.
- AI never replies to itself, duplicates a response, or starts an unbounded thread.
- Ten simultaneous posts queue fairly; no more than configured global/per-child quotas are exceeded.
- Simulated 429/5xx results in bounded backoff and no duplicate messages or false success indicators.
- AI output containing unsafe content is blocked before publication and recorded for review.
- The provider receives only the minimum approved public text/context; no profile identifiers or sensitive child data.
- No provider secret exists in APK, Git history, or client logs.
- If AI is offline or the daily quota is exhausted, children can still talk to one another and the UI clearly indicates the companion is temporarily unavailable.
