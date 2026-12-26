# EMA Junior Design System

Status: v1.0 foundation for all sections. This is a product contract, not a claim that every token is already applied in the app.

## Brand lockup
- Use the supplied official EMA logo asset exactly as delivered.
- Never redraw, recolor, crop, distort, animate, or add decoration inside the logo.
- The exact approved lockup is the original EMA logo with the Persian word «ایما» and the smaller Persian word «کودکان» beneath it. Do not substitute «Junior».
- Preserve the original mark pixel-for-pixel: no recoloring, redrawing, re-typesetting, cropping, distortion, proportion changes, added star/mascot, or decorative edits.
- Use this same approved lockup in the app header, relevant in-app brand placements, splash/launch experience, and Android launcher icon. The launcher icon must use the exact logo artwork, carefully fitted on its icon canvas without altering the logo itself; only the surrounding canvas/margins may be adapted.
- The user has already supplied and approved the logo in an earlier conversation. Do not ask them to upload or approve it again. The remaining production task is to recover the exact original asset from the prior attachment/project files and store it as a version-controlled asset; do not recreate it from a text description.
- Until the exact original asset is recovered, do not ship the temporary sparkle icon as the final brand mark.

## Audience and personality
- Primary audience: ages 10–15.
- Curious, capable, optimistic, respectful, contemporary.
- Avoid preschool motifs, cartoon mascots, excessive emoji, childish sticker packs, neon cyberpunk, and adult enterprise-dashboard austerity.
- The interface should feel like a thoughtful creative learning club.

## Core palette
| Token | Hex | Usage |
|---|---|---|
| Ink 950 | #090F20 | deepest page background |
| Ink 900 | #10182D | main background |
| Navy 800 | #182642 | elevated surface |
| Slate 700 | #263754 | secondary surface |
| Text 100 | #F2F5FC | primary text |
| Text 300 | #C3CEE1 | secondary text |
| Text 500 | #8998B3 | tertiary text only |
| Cyan 300 | #77D8E6 | primary action/focus |
| Cyan 500 | #35AFC2 | active states |
| Violet 300 | #B5A2FF | learning/category accent |
| Gold 300 | #F2CE7B | achievement accent only |
| Danger 300 | #F08B91 | safety/error |
| Success 300 | #8BCDB2 | confirmed success |

Rules:
- No neon green.
- Gold is not a general-purpose accent; reserve it for achievements and rare highlights.
- Never encode status by color alone; pair with text/icon.
- Text on surfaces must maintain strong contrast. Avoid low-opacity body text.

## Typography
- Persian-first type system with proper Arabic/Persian glyph shaping and RTL.
- Use one Persian-capable family consistently across headings, body, labels, and controls; fallback to system sans-serif only if the font asset is unavailable.
- Suggested scale: display 28–32sp, screen title 22–26sp, section title 17–20sp, body 14–16sp, metadata 12–13sp.
- Body line height 1.45–1.6; avoid dense paragraphs.
- Numeric values use tabular figures where supported; keep XP, stars, dates and counts visually aligned.

## Spacing and shape
- Base spacing unit: 4dp.
- Common spacing: 8, 12, 16, 20, 24, 32dp.
- Card radius: 20dp; controls radius: 14–16dp; pill radius: full.
- Minimum interactive target: 48dp.
- Cards should have clear hierarchy, not nested glass panels inside glass panels.
- Borders are subtle and purposeful; shadows are soft and sparse.

## Background photography
- Use original/licensed images only.
- Full-screen image is decorative and must be subdued with blur/fade and a dark overlay.
- The background must never reduce text contrast or compete with content.
- Crop responsively with a stable focal point; provide a dark gradient overlay stronger behind text and controls.
- Avoid embedding text, logos, UI elements, faces, or identifiable children in background art.
- Provide a solid-color fallback if the image cannot load.

## Iconography
- Use one consistent outline icon family with consistent stroke weight.
- Icons support labels; they do not replace important words.
- No emoji as navigation icons.
- Use filled variants only for selected states or unmistakable primary actions.

## Motion
- Motion is brief, calm and purposeful (120–220ms for most transitions).
- Respect system reduced-motion preference.
- No continuous decorative particles, pulsing buttons, bouncing cards, or autoplaying video.
- Loading uses small skeletons or subtle progress indicators, never a full-screen blocking animation for routine refreshes.

## Component states
Every reusable component must define:
- default;
- pressed/focused;
- disabled;
- loading;
- error where applicable;
- selected/active where applicable.

## Accessibility and localization
- RTL is structural, not just text alignment.
- Back/forward icon direction must be mirrored appropriately for RTL.
- Support system font scaling and screen readers.
- Do not truncate primary instructions or safety copy.
- Persian copy must be conversational, concise and age-appropriate; avoid baby talk and formal bureaucracy.

## Cross-section consistency
Home, Academy, Missions, Community, News, Rewards, Profile and Parent Portal use the same palette, spacing, type, card, button, icon and state rules. A section may introduce a semantic accent, but may not invent a separate visual language.

## Visual redesign direction — approved 2026-12-20

This section supersedes any earlier interpretation that EMA Junior should look like a dark enterprise dashboard. The product should feel like a lively, contemporary social discovery club for ages 10–15.

### Overall visual character
- Use a light, welcoming canvas for the main social experience: soft warm white, mist blue, pale lavender and restrained peach/mint accents.
- Keep the existing deep navy palette only for selected immersive learning experiences or image overlays where it improves legibility; it is no longer the default surface for every screen.
- Prefer editorial photography, illustrated learning scenes, and distinct visual thumbnails over rows of generic icon-only tiles.
- Use color with purpose and confidence, but avoid preschool clip-art, babyish mascots, excessive emoji, neon cyberpunk and corporate admin-dashboard styling.
- The result should feel closer to a creative youth club and shared discovery space than a school portal or chat clone.

### Home is the social gathering place
- The home screen is the primary shared social space, not a dashboard that links away to a separate feed.
- Lead with a warm greeting and a large photographic welcome/host area.
- Place the shared conversation stream directly on the home page: child posts, the EMA Junior AI host, and verified human moderator/admin messages appear in the same chronological environment with honest identity labels.
- News should enter the conversation as short, friendly AI-hosted discussion prompts, not as a detached newspaper feed.
- Place discovery destinations below the social conversation: Academy, Nature, Missions, Maker, Skills and Family.
- Each destination needs a recognizable photo or designed visual tile; avoid repeating the same generic rounded icon card.
- Keep the profile action visible but secondary.

### Conversation and identity
- Human moderator messages use the moderator's account identity and a clear, small moderator marker.
- AI-generated messages are attributed to «ایما جونیور».
- Do not impersonate a human or conceal whether a message was authored by AI or a person.
- The human moderator should be able to participate naturally in the same community stream, subject to the same child-safety moderation, audit and role checks.

### Implementation status
- The Android home screen has received a first visual pass toward this direction: light canvas, photographic welcome hero, integrated community preview, friendly news prompt, and image-led destination tiles.
- News, Maker, Skills, Family and Rewards have now received a first light-surface pass with navy typography, softer accent colors and white content cards. Their underlying data, safety and progression behavior is intentionally unchanged.
- This is not yet a claim that every Android section has been redesigned. Apply the same design language section-by-section and verify navigation, loading/error/empty states, accessibility and build output before release.



## Color refresh — approved 2026-12-21

This update combines the official black EMA Junior identity with the user's request for a more cheerful, attractive experience for ages 10–15. It supersedes the earlier light-canvas default for the current Android visual pass.

- Keep a deep near-black / midnight-violet base so the official black logo remains legible and coherent.
- Make the interface feel lively through purposeful color: electric-but-soft violet, bright turquoise, sky blue, coral/peach and warm yellow.
- Use colorful gradient hero panels and selected actions, not a rainbow on every component.
- Use translucent dark-glass cards with clear borders and generous spacing; avoid flat gray admin panels.
- Keep body text high-contrast white or soft lavender; never use saturated color for long text.
- Reserve coral for community/social accents and attention states, turquoise for learning/help, violet for creative tools, and warm yellow for small highlights.
- Avoid neon green, harsh fluorescent colors, preschool illustration styles and excessive emoji.
- The home page remains social-first; the AI mentor is a prominent, clearly identified shortcut and a separate tool from the community feed.
