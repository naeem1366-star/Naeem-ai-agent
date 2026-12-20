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


## Editorial policy update — live, multi-source Persian news

The feed must feel current and genuinely interesting to ages 10–15. Do not over-sanitize it into a preschool feed or fill it with strange, trivial "kid-only" curiosities. Children deserve real news, explained clearly and responsibly.

### Coverage mix
Maintain several parallel desks and combine them into one Persian feed:
- Video games and gaming culture: official game updates, launch announcements, patches, expansions, events, hardware, studios, age ratings and family-suitable games.
- Technology and AI: major product launches, useful apps, robotics, space technology, inventions and digital safety.
- Science, space, nature and animals.
- Sports and major cultural/entertainment stories that are suitable for the audience.
- World events only when a clear, age-appropriate explanation is possible and the story is not needlessly distressing.

Gaming is a first-class editorial category, not an occasional novelty. A story about GTA VI, for example, may be relevant as industry news (release, studio announcement, technical innovation, update, soundtrack, platform or business context), while the game itself is clearly labeled Mature/18+ where applicable. Do not turn coverage into a recommendation to play it, do not include graphic/sexual content, and do not imply that age-restricted games are suitable for children. Distinguish news about a game from an endorsement of playing it.

### Source diversity and verification
Never depend on one publisher or one news site. Discover leads from multiple independent source groups:
1. Primary sources: official developer/publisher newsroom, platform-holder announcements, studio blogs, official science institutions, space agencies, sports bodies and product release notes.
2. Established reporting: reputable technology, gaming, science and general-news desks; use more than one independent outlet for consequential claims.
3. Youth-focused explainers: DOGO News, BBC Newsround, CBC Kids News, NewsForKids.net, TIME for Kids, First News, Newsela, Space Scoop and similar sources. Use these for age framing and topic discovery, not as the only evidence for breaking facts.
4. Age/context review: Common Sense Media and official rating bodies (ESRB, PEGI and relevant local classification boards).

For a breaking or disputed story, require a primary source plus at least one independent reputable report before publishing. If sources disagree, say so plainly and hold uncertain details. Never convert rumors, leaks, fan theories or unverified social posts into facts. Label rumors as rumors only when there is a strong editorial reason to cover them, and keep them out of the default child feed.

### Persian writing and presentation
- Every card headline, summary, caption, category, warning and explanatory label shown to the child is in natural Persian.
- Keep original names, product names, game titles and technical terms in their recognizable form when translation would confuse the reader; explain them briefly in Persian.
- Write original Persian summaries, not machine-translated headlines and not copied article text.
- Each story has: a concise headline, 2–4 short paragraphs, why it matters, source name(s), original publication time, last verified/updated time, and age/content note where relevant.
- Separate facts from analysis. Add a short «چی می‌دونیم؟» / «چه چیزی هنوز قطعی نیست؟» panel for developing stories.
- Do not use clickbait, sensational language, unexplained slang, or baby-talk.

### Update frequency and feed freshness
- Run source discovery at least every 30 minutes for high-velocity gaming/technology desks and every 2–4 hours for slower desks; refresh immediately when a trusted primary-source feed publishes a major announcement.
- Publish only after editorial verification and age/context checks. Freshness never overrides accuracy.
- Show a clear timestamp such as «۲۰ دقیقه پیش» and the exact date/time inside the article.
- Deduplicate by canonical URL and story fingerprint; merge follow-up coverage into one evolving story when it is the same event.
- A story update must show what changed since the previous version; do not create a new card for every tiny revision.
- Keep the main feed focused: newest important items first, with editorial ranking for relevance, not raw volume. Use a separate «همه خبرها» archive for lower-priority items.
- Target 5–12 genuinely useful updates per day across desks when the news cycle supports it; never invent or pad stories to hit a quota. Major breaking days can exceed this, but notifications remain selective.

### Editorial safety and age labels
- Use a visible label: «مناسب برای گفتگو» for the news article, and a separate content rating for the underlying game/video/product where relevant.
- Do not publish explicit images, graphic violence, sexual material, hate content or harmful instructions.
- For mature-rated games such as GTA VI, cover industry news in neutral language and visibly state the official age rating; do not show gameplay clips or promotional imagery that expose children to mature content.
- Videos never autoplay. Use official, age-reviewed clips only, with captions and a safe thumbnail.
- Every story has a report/correction route. Corrections retain a visible update note.

### Reference sources and current examples
- Common Sense Media's 2026 list of child-friendly news resources includes Newsela, NewsForKids.net, TIME for Kids, CBC Kids News and DOGO News; this supports a multi-source discovery mix, not exclusive reliance on one site.
- The Guardian Foundation's child-friendly news guide highlights BBC Newsround, DOGO News, First News, News for Kids and Space Scoop.
- Rockstar's official Newswire is a primary source for GTA VI announcements. At the time this specification was updated (20 Dec 2026), Rockstar's official Newswire listed the game as available and had a 11 Dec 2026 post for its original score; Take-Two's official announcement states the game is rated M for Mature by ESRB. This is an example of how to report a relevant industry development while making the age classification unmistakable.
- Official sources: https://www.rockstargames.com/newswire
- Youth news directory: https://www.commonsensemedia.org/lists/best-news-sources-for-kids
- Child-friendly news guide: https://theguardianfoundation.org/programmes/newswise/schools/child-friendly-news

### Acceptance tests
- [ ] Feed has Persian copy throughout.
- [ ] At least four distinct source families are represented across a normal week.
- [ ] A gaming/technology desk includes real product and studio updates, not only generic educational trivia.
- [ ] A GTA VI news item can be covered without implying the game is suitable for children; official M/18+ classification is clear.
- [ ] Breaking claims are verified against primary and independent sources.
- [ ] Last-updated time and correction history are visible.
- [ ] No rumors/leaks presented as facts.
- [ ] No copyrighted full article text or unlicensed imagery/video.
- [ ] No autoplay and no graphic/mature media in child-facing cards.
- [ ] No filler stories just to meet a posting quota.


## EMA Junior presenter voice — required editorial format

The child-facing news feed is hosted by a consistent AI presenter identity: «ایما جونیور». It should feel like a curious, friendly companion talking with the child, not a newspaper, RSS reader, or school worksheet. Keep the language natural, warm, playful and age-respectful for ages 10–15; never baby-talk, overuse emojis, or pretend the AI personally witnessed an event.

### Required card structure
1. A small, consistent presenter signature: «ایما جونیور».
2. A short conversational opener that fits the desk, e.g. «سلام بچه‌ها! یه خبر تازه از دنیای بازی‌ها پیدا کردم 🎮».
3. A short original Persian headline that tells the actual news.
4. A compact teaser of 1–3 short sentences. Explain the important point; do not dump the source article.
5. A relevant, rights-cleared image or safe original illustration. If no approved visual exists, show a designed category illustration; never a broken image or an unrelated stock photo.
6. A natural invitation to interact, e.g. «به نظرتون این تغییر چه اثری روی بازی داره؟» or «دوست دارید دفعه‌ی بعد درباره‌ی کدوم بخشش حرف بزنیم؟».
7. Quiet source attribution and publication/update time, plus any required age/content label.

### Article / conversation view
- Start with a brief presenter line, then explain the story in 2–4 short Persian paragraphs.
- Include «چرا جالبه؟» and, when needed, «چی می‌دونیم؟ / چی هنوز قطعی نیست؟».
- End with one meaningful question or a safe, optional mini-poll. Do not collect sensitive personal information.
- Make the original source easy to open, but do not send children to unsafe or age-inappropriate pages without a safe interstitial.
- Keep the child in control: no forced replies, streak pressure, or reward for engagement.

### Gaming desk and tips
- Cover genuine game updates, studio announcements, patches, release/platform news, events, and verified tips.
- A “cheat code”, secret, or walkthrough tip may only be published after checking the exact game, platform, version/patch and source. Label it clearly as verified or community-reported; never invent codes or promise that an unverified code works.
- For mature-rated games such as GTA VI, the AI presenter may discuss neutral industry news (such as a studio announcement or technical update), but the card must clearly state the official age rating and that the rating applies to the game itself. Do not show mature gameplay, graphic imagery, or encourage children to play it.
- A safe, rights-cleared image can accompany a story; it must not be a misleading screenshot or imply that an age-restricted game is appropriate.

### AI editorial generation and publishing pipeline
- AI prepares the Persian presenter opener, concise headline, teaser, conversational question, and article explanation from verified source material. It must preserve factual claims and source links and must not invent details, dates, images, codes, quotes, or game features.
- The generation step is not itself approval. Every candidate passes source verification, age/content review, media-rights review, and editorial approval before appearing in the child feed.
- Keep structured fields for presenter_intro_fa, headline_fa, teaser_fa, interaction_question_fa, body_fa, image_url, image_credit/license, age_label, source metadata, verification notes and editorial status.
- If the AI rewrite or verification fails, hold the item for human review; never fall back to publishing raw RSS text as if it were an EMA Junior post.
- The Android UI must not imply that AI-generated copy is already live until this backend pipeline is deployed and approved content is available.
