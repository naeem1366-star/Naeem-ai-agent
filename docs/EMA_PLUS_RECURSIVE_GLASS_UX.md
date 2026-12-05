# EMA Plus — Unified Recursive Glass Workspace

## Product decision
EMA Plus is the single entry point for the complete AI workspace. The first screen is a plan/access chooser that clearly separates **Free tools** and **Paid tools**. Only after choosing an access tier does the user enter the capability domains. The old “AI Studio” and “My Tools” destinations are removed as separate concepts.

## Primary information architecture
### Level 0 — EMA Plus
The root screen contains:
- Brand/title: EMA Plus.
- Two clear access groups/cards: **Free tools** and **Paid tools**.
- A concise explanation of access, usage limits and pricing/credits where available.
- Search across all available tools.
- A small wallet/usage utility entry.

Do not place Smart tools / Create / Voice / My tools as the first screen's competing top-level destinations. Access tier comes first.

### Level 1 — Access tier
When the user chooses Free or Paid, show the same capability domains, filtered by entitlement:
1. Smart tools & intelligence.
2. Create & media.
3. Conversation & voice.
4. Personal life & workspaces.

Free/Paid is an access and entitlement filter, not two different product architectures. A capability may appear in both tiers when different models, quotas, or features differ. Show a lock/upgrade indicator only when a specific item actually requires paid access. Never imply that a feature is paid or free without checking entitlement/catalog data.

### Level 2 — Capability domain
Open the selected domain as a new foreground layer:
- Smart tools & intelligence: research, reasoning, app building, semantic search, content safety, market analysis, planning and other existing analytical tools.
- Create & media: image, video, music, albums, creative projects and other production tools.
- Conversation & voice: chat, live conversation, speech-to-text, text-to-speech, voice transformation and related assistants.
- Personal life & workspaces: travel, nature/trail, fitness, markets, finance, think room, news, journal, music, podcast, social, health, memory, planner and other existing personal tools.

## Merge “My Tools” into capability domains
“My Tools” is no longer a separate destination, root card, tab, or detached hub. Existing personal workspaces must be integrated into the domain where users naturally expect them:
- Finance, markets and wallet-related analysis -> Smart tools & intelligence (financial workspace can remain a destination within this domain).
- Think Room, research, news and planning -> Smart tools & intelligence.
- Image/video/music creation, albums and creative projects -> Create & media.
- Music listening and podcasts may be surfaced in Conversation & voice or Create & media depending on the action; do not duplicate the same tool in multiple places without a clear reason.
- Fitness, health, travel, trail, journal, memory, social and other personal-life tools -> Personal life & workspaces.
- Existing tools retain their callbacks, stored data, and workspace behavior. This is a navigation reorganization, not a feature deletion or data migration.

Where a personal workspace naturally spans domains, give it one canonical home and optionally contextual shortcuts from related domains; do not duplicate its underlying screen or data.

## Recursive glass navigation
Use a recursive depth stack, not a conventional page replacement:
- Selecting Free/Paid moves the EMA Plus root behind the chosen access layer.
- Selecting a capability domain moves the access layer behind it.
- Selecting a tool moves the domain layer behind the tool workspace.
- Each previous layer scales to about 0.90–0.94, moves upward 14–22dp, and fades to 0.30–0.45 alpha.
- The active layer scales to 1.0, comes forward, and gets strongest contrast and typography.
- Use subtle perspective (2–5 degrees maximum), not a spinning carousel.
- Spring-based transitions around 420–560ms; interruptible, low-jank.
- Keep only the active level and immediate parent visibly layered. Older levels fade away to avoid clutter.

## Visual language
- Dark midnight/navy base with restrained teal, ice-blue and violet accents.
- Frosted translucent surfaces: layered gradients, thin low-alpha borders, soft ambient shadows and restrained background blur.
- Maintain text contrast; no text over busy decoration.
- Clear hierarchy, short labels, consistent icon containers, spacing, radii and card heights.
- Avoid excessive glow, tiny text, dense grids, duplicate entry points and excessive explanatory copy.

## Navigation controls
- Persistent breadcrumb: EMA Plus / Free or Paid / domain / tool.
- Back returns exactly one level and reverses the same depth animation.
- “Back to EMA Plus” returns directly to root.
- Android system back follows the same one-level behavior.
- Keep wallet/usage as a compact utility action, not a competing primary destination.

## Entitlement and pricing integrity
- Build Free/Paid lists from the live catalog and the user's actual entitlement state.
- Clearly show quota/limits, model availability and any price only when returned by trusted backend data.
- Never hard-code guessed pricing or classify all tools in a domain as paid.
- If entitlement cannot be checked, show a neutral “availability not confirmed” state rather than a false promise.
- Payment gateway and billing integration are out of scope for this UX change and must not be modified.

## Interaction, accessibility and performance
- Search within each level; root search can search all tools.
- Single selection target per card; no nested clickable controls.
- Tap targets at least 48dp.
- Preserve selected model, recent workspace and per-category selections when navigating.
- Respect RTL Persian and LTR English.
- Respect reduced motion where possible; use fade/scale fallback.
- Use stable Compose keys and animation APIs; do not animate large blurred layers or reload model catalogs during navigation.
- Validate on a low-memory Android device; prioritize stable 60fps.

## Acceptance criteria
- Exactly one user-facing root: EMA Plus.
- First decision is Free tools or Paid tools.
- Both access tiers lead into the same four capability domains, filtered by entitlement.
- “My Tools” is not a separate root or hub; every existing personal tool has a canonical place in the domains above.
- Navigation uses layered recursive depth transitions and clear back/root controls.
- Existing callbacks, data and workspaces are preserved.
- Payment integration is untouched.
- UI does not claim unverified tool availability or completion.
