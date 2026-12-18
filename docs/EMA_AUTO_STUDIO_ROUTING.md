# EMA Auto Studio — automatic routing

## Product behavior
- The agent workspace has one mode only: advanced/premium.
- Users describe the project goal; they do not choose a model per agent.
- The Android client sends no per-agent model overrides. The Edge Function is authoritative.
- Only models returned by the live, callable, paid Gisoo chat catalog with verified non-zero pricing are eligible.
- Provider families are inferred from the live catalog (for example OpenAI, Anthropic/Claude, Google/Gemini, xAI/Grok, DeepSeek, Qwen, Perplexity, and Astra only if the catalog actually identifies it).
- The server keeps the strongest available catalog model for each provider family, then distributes provider families across roles before reusing one. Role suitability breaks ties.
- If a provider family or model is absent from the connected catalog, it is not fabricated or advertised as connected.
- Actual requests go through the existing wallet reservation/settlement path; no fixed per-project cap is added.

## Task-aware team
- Video briefs create script, voice-planning, and video-director roles.
- Image/design briefs create visual-design and design-review roles.
- Research briefs include source gathering and researcher roles.
- Other briefs receive execution, editing, critique, revision, risk, and quality roles.

## Media execution boundary
The current agent execution loop calls chat-completion models for its agent steps. The video/image/audio specialist roles currently prepare and review production instructions; they do not yet submit media-generation jobs from inside the agent workflow. The existing OpenRouter video endpoint is a super-admin-only, fixed-model management route and is not an end-user wallet-billed agent route. Do not route ordinary user tasks through that shared key or claim that a video/image/audio file was generated until a user-scoped, wallet-billed media executor is integrated and verified.
