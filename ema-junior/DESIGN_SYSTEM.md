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
