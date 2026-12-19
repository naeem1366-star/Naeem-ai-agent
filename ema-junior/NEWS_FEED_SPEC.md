# EMA Junior — News & Community Feed Specification

Status: product specification and editorial workflow; NOT YET wired into the Android UI. Target audience: ages 10–15. Locale: Persian-first, RTL.

## Product decision

The first screen after a child is fully approved is a single, vertically scrollable community timeline titled «ایما جونیور داره حرف می‌زنه!». It combines:
- EMA Junior editorial posts (clearly marked with the EMA Junior identity).
- Approved posts from children and their friends.
- A composer for the signed-in child, subject to moderation.
- A separate saved-news library with categories and search.

Editorial posts are not fake child accounts. They have a distinct verified publisher identity and a visible source/date line. User posts and editorial posts have different badges and moderation paths.

## Main-screen layout

- Header: «ایما جونیور داره حرف می‌زنه!» plus category chips: همه، بازی‌ها، علم و فضا، حیوانات و طبیعت، ورزش، ترفند و معما.
- Timeline occupies roughly 70–75% of usable screen height and scrolls independently; load older entries in pages (initial 20, then cursor pagination). New entries appear at the top without jumping the reader's scroll position.
- Each editorial card: cover image (mandatory), headline, 2–4 short Persian paragraphs, category, source name, publication date/time in the user's locale, estimated reading time, and optional video preview.
- Editorial controls: «ذخیره»، «منبع خبر»، «ویدیو» (only when a safe, reviewed video exists). No open comments on editorial news by default; discussion can be a separate moderated thread.
- Child post cards: handle/display name, exact posted date/time, text/media, moderation state only to the author, report/block controls, and reactions. Do not expose precise location or school.
- Composer: text first, optional image/project attachment, clear audience label. User sees «در حال بررسی» until moderation approves publication.
- Saved section: «خبرهای ذخیره‌شده» with filters «بازی‌های جدید»، «علم و کشف»، «رازها و معماها»، «طبیعت و حیوانات», plus search. Saved records retain source, original publication date, and saved date.

## Editorial sources to pilot

1. DOGO News — primary general kids-news source. It covers science, technology, sports and current events, and Common Sense Media reviews it as age 9+ with short articles, photos and occasional videos. Use it for topic discovery and factual leads; write original Persian summaries, do not republish full article text.
   - https://www.dogonews.com/
   - https://www.dogonews.com/category/technology
   - https://www.dogonews.com/category/science
   - Independent age/context review: https://www.commonsensemedia.org/website-reviews/dogo-news

2. Pixelkin — primary family-focused video-game news source. It describes its coverage as gaming news, reviews and tips for families, and its recent stories include family-friendly game releases and events.
   - https://pixelkin.org/
   - Pilot example: Winter Break Showcase featuring 20+ upcoming family-friendly games (18 Dec 2026): https://pixelkin.org/2026/12/18/winter-break-showcase-looks-at-20-upcoming-family-friendly-video-games/

3. Common Sense Media — secondary age/context review, not a source to copy. Use it to check game suitability, online risks and family guidance.
   - https://www.commonsensemedia.org/

4. Official developer/publisher channels and press kits — verify release dates, platforms, trailers and assets. Prefer official trailers hosted by the publisher/developer, with a child-safe preview and captions.

## Initial editorial backlog (draft topics; re-verify before publication)

- Games: the 18 Dec 2026 Pixelkin family-games showcase — explain what a showcase is, choose only titles whose age rating and content are suitable for 10–15, and clearly label platforms and release windows. Source: Pixelkin article above.
- Science/space: Earth's temporary mini-moon 2026 QQ8 — explain what a temporary mini-moon is, why it is not the same as our Moon, and how scientists track near-Earth objects. Verify against a primary astronomy source before publication. Discovery lead: DOGO News.
- Nature: olive ridley sea-turtle hatchlings released on California beaches — explain why hatchlings need safe beaches and how people can protect nesting habitats. Verify exact dates/counts with the relevant wildlife authority before publication. Discovery lead: DOGO News.
- Technology: humanoid robot competitions — explain what a humanoid robot can and cannot do; avoid hype and distinguish demonstrations from real-world capabilities. Discovery lead: DOGO News.

These are editorial leads, not approved live posts. Each needs source verification, child-friendly rewriting, an age/content check, a licensed image or official media asset, and editor approval before publishing.

## Daily editorial workflow

- Run a daily discovery pass across the approved source list.
- Deduplicate by canonical URL and story fingerprint; do not post the same topic repeatedly.
- Prefer developments from the last 24–72 hours; label older explainers as «پرونده ویژه» rather than «خبر فوری».
- Verify every material claim against at least one primary source (official publisher, scientific institution, public agency, or event organizer). Record source URL, source publication date, retrieval time, and editor.
- Write a fresh Persian summary for ages 10–15: lively headline, 100–180-word story, a «چرا جالبه؟» box, and one optional question. Never translate or republish a whole source article.
- Mandatory game gate: check ESRB/PEGI or official publisher age guidance and review content. Exclude adult-only, 17+/18+, horror-heavy, sexual, graphic-violence, gambling-like, or otherwise unsuitable games. A trending game is not automatically child-appropriate.
- Images: use publisher press-kit assets only where their terms permit editorial use, or assets with a clear reuse licence. Store source/credit/licence alongside each image. Do not scrape and rehost a publisher's copyrighted hero image without permission. If no reusable image is available, create an original illustration that does not imitate protected characters/logos.
- Video: prefer official trailers or educational videos from verified channels. Embed/link to the original host rather than downloading/re-uploading. Check the entire clip, thumbnail, captions and surrounding recommendations for age suitability; no autoplay.
- Publish only after editorial review. Keep corrections/version history and a «گزارش این خبر» action.
- Target cadence: 3–5 useful editorial posts daily when enough verified stories exist; quality beats filling a quota. If there is no suitable news, publish a clearly labelled evergreen puzzle or explainer, not fabricated news.

## Data contract for a future junior_news_items table

- id (uuid), slug (unique), title_fa, summary_fa, why_it_matters_fa, category, source_name, source_url, source_published_at, retrieved_at, published_at, editor_id, editorial_status (draft/review/approved/published/rejected), age_min, age_max, content_rating, image_url, image_credit, image_license, video_url, video_provider, video_reviewed_at, is_featured, created_at, updated_at.
- Store original-source metadata and media rights. Never accept arbitrary public media URLs from child-submitted posts as editorial media.
- Only server/editor workflows can insert or publish editorial items. Children can read published items only after email verification, active account status and guardian consent have been confirmed.
- The mobile client must not hold service-role credentials. Expose read access through a JWT-protected Edge Function that checks account and guardian status. Use cursor pagination and return only published items.
- Saved news should be a separate per-user relation with ownership checks and RLS.
- News and child posts share the visual timeline but remain distinct data types and moderation pipelines.

## Acceptance tests

- First screen shows a mixed timeline with visibly distinct EMA editorial and child-post identities.
- Every editorial post has an image, source attribution and date/time; video is optional and reviewed.
- Timeline scrolls independently and paginates without duplicating or losing items.
- Saved stories survive app restarts and can be filtered/searched.
- No draft, rejected, or pending editorial item is visible to children.
- No unapproved child post is visible to other users.
- Adult-rated games and unsafe videos are blocked from the editorial feed.
- Dates are displayed in local time; source publication date and EMA publication time are not conflated.
- Offline/error states are honest and never replace live news with fabricated sample posts.
