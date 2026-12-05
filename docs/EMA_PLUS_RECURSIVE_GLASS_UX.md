# EMA Plus — Unified Recursive Glass Workspace

## Product decision
EMA Plus is the single home for both the AI Studio and the user's personal tools. They are not separate destinations, tabs, or competing hubs. Remove the conceptual split between “AI Studio” and “My Tools”; both are branches in the same EMA Plus tree.

## Navigation model
Use a recursive depth stack, not a conventional page replacement:
- Root: EMA Plus.
- Level 1: three primary branches — Smart tools, Create, Conversation & voice — plus a clearly visible “My tools” collection in the same root.
- Level 2: a selected branch expands into its relevant tools. Personal tools are first-class entries here, not hidden in a separate app area.
- Level 3: selecting a tool opens its workspace while preserving the navigation stack.

At every transition, keep the previous level visible behind the active level:
- Previous level scales to about 0.90–0.94, moves upward 14–22dp, and fades to 0.30–0.45 alpha.
- Active level scales to 1.0, moves to the foreground, and receives the strongest contrast and typography.
- Use subtle perspective rotation (small, around 2–5 degrees), never a spinning carousel.
- Animate with spring-based motion (roughly 420–560ms), interruptible and low-jank.
- Keep the stack shallow: show only the active level and its immediate parent; older levels fade out to avoid visual clutter.

## Visual language
- Dark midnight/navy base with restrained teal, ice-blue and violet accents.
- Frosted translucent surfaces: layered gradients, thin low-alpha borders, soft ambient shadows and restrained background blur.
- Glass panels must preserve contrast and legibility; do not put text over busy decoration.
- Large, calm root title “EMA PLUS”; concise subtitle and one primary action per card.
- Use consistent icon containers, spacing, corner radii and card heights.
- Avoid excessive glow, tiny text, dense grids, and duplicated entry points.

## Navigation controls
- Persistent compact breadcrumb/back control at the top: EMA Plus / current branch / current tool.
- Back returns exactly one level and reverses the same depth animation.
- A visible “Root” control returns directly to EMA Plus.
- Android system back follows the same one-level behavior.
- Do not use a “reset” label; use “بازگشت به ریشه” / “Back to root”.
- Keep wallet/usage in a compact utility action, not as a competing primary branch.

## Root information architecture
1. Smart tools: research, reasoning, app building, semantic search, content safety and other utility models.
2. Create: image, video, music and future creative tools.
3. Conversation & voice: chat, live conversation, speech-to-text, text-to-speech and voice transformation.
4. My tools: personal workspaces such as Travel, Nature/Trail, Fitness, Markets, Finance, Think Room, News, Journal, Music, Podcast, Social, Health, Memory, Planner and other existing FeatureHub entries. Show this as a first-class glass panel on the same root, not as a separate hub.

## Interaction rules
- Root cards are horizontally browsable on small screens but must not hide “My tools” below an unnecessarily long scroll.
- Use a single selection target per card; avoid nested clickable controls.
- Show a small count or concise description rather than long explanatory copy.
- Search is available within a branch when there are many tools.
- Keep selected model, recent workspace and per-category selections intact when navigating back and forth.
- All actions must route to existing workspace callbacks; do not create decorative controls without behavior.

## Accessibility and performance
- Respect reduced-motion settings where possible; provide a fade/scale fallback.
- Use stable keys and Compose animation APIs; avoid animating large blurred layers or triggering full catalog reloads during transitions.
- Keep tap targets at least 48dp.
- Ensure Persian RTL layout and English LTR layout both work.
- Validate on a low-memory Android device; prioritize stable 60fps over heavy blur effects.

## Acceptance criteria
- There is one and only one primary entry point named EMA Plus.
- AI Studio capabilities and My Tools are discoverable from that same root.
- Selecting a branch produces the described layered depth transition.
- Back and Root controls work consistently at every depth.
- No separate “AI Studio” and “My Tools” destinations remain in the user-facing navigation.
- Existing tools retain their current callbacks and functionality; visual unification must not imply unimplemented features are complete.
