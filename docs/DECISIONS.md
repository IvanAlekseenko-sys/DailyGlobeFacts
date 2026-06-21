# Architectural Decisions

Every significant decision recorded with context and reasoning.

---

## D001: Real photography over template backgrounds

- **Date:** 2026-06-21
- **Status:** Accepted
- **Previous approach:** Dark navy template + world map silhouette for all slides
- **Problem:** Template backgrounds look generic and don't convey the actual location. Educational geography content benefits from authentic photography. Account looks like a facts page, not a publication.
- **Decision:** Switch to real photographs sourced from Pexels API as primary background for all carousel slides. AI-generated images as fallback only.
- **Reasoning:** Real places should use real photographs. Educational content benefits from authenticity. Pexels provides free (200 req/hr), high-quality portrait photos. Search enrichment adds landscape/nature keywords to improve relevance.
- **Implementation:** `image.service.ts` (Pexels API + caching), `photo-renderer.ts` (gradient overlays + text rendering)

---

## D002: Object label on every slide

- **Date:** 2026-06-21
- **Status:** Accepted
- **Previous approach:** No subject identification — reader must infer topic from fact content
- **Problem:** User explicitly stated: "Пользователь не должен угадывать тему карусели." Without clear identification, carousel slides feel disconnected and confusing.
- **Decision:** Add small accent-colored object label (e.g., "LAKE BAIKAL", "SAHARA DESERT") above the hero headline on every fact slide. Two-level hierarchy: object label (small, accent) → hero headline (large, white).
- **Reasoning:** User should NEVER guess what the carousel is about. Object label provides instant context. Hero headline can be emotional/intriguing without sacrificing clarity.
- **Implementation:** `drawObjectLabel()` function in both `renderer.ts` and `photo-renderer.ts`

---

## D003: HERO + SUPPORT format for fact slides

- **Date:** 2026-06-18
- **Status:** Accepted
- **Previous approach:** MAIN TEXT + EMPHASIS format — main sentence first, emphasis below
- **Problem:** Old format had no clear visual hierarchy. Text blocks blended together. No "scroll-stopping" moment.
- **Decision:** HERO (2-5 words, ExtraBold 72px) above SUPPORT (1 sentence, Regular 36px). Hero is the punchline, support is the explanation.
- **Reasoning:** Instagram users scan in <3 seconds. A large, punchy hero text stops the scroll. Support text provides context for those who want to read more. Creates clear visual hierarchy.

---

## D004: Bundled fonts over system fonts

- **Date:** 2026-06-18
- **Status:** Accepted
- **Previous approach:** System Arial font on all platforms
- **Problem:** System Arial on Linux (Railway) doesn't support full Unicode — causes squares/boxes for special characters. No typographic control.
- **Decision:** Bundle Montserrat TTF files in `assets/fonts/` and register via `registerFont()`. No system fonts used.
- **Reasoning:** Consistent rendering across Windows (dev) and Linux (Railway). Full Unicode support. Professional typography with ExtraBold/Bold/Regular weights.

---

## D005: Story-based carousel approach

- **Date:** 2026-06-18
- **Status:** Accepted
- **Previous approach:** 5 independent facts per carousel (Wikipedia-style list)
- **Problem:** Random facts feel disconnected. No narrative arc. Reader has no reason to swipe through all slides.
- **Decision:** ONE story around ONE strongest fact. Each slide escalates: Hook → Scale → Comparison → Mystery → CTA. Every slide must make reader want to see the next.
- **Reasoning:** Story progression creates engagement. Users swipe to learn more, not just to see random facts. Instagram algorithm favors completion rate (swipes through all slides).

---

## D006: Template design — dark navy + world map

- **Date:** 2026-06-17
- **Status:** Accepted (alternative to photo-based)
- **Previous approach:** Generated new designs per post
- **Problem:** Inconsistent visual identity across posts. No brand recognition.
- **Decision:** Use user's custom template (`bg-template.png`) as base for ALL carousels. Dark navy (#0d1b2a) + world map silhouette. Only change content, not visual style.
- **Reasoning:** Unified branding. Template provides consistent visual identity. Faster rendering (no design generation per post). User explicitly requested this approach.

---

## D007: 4 slide types for visual variety

- **Date:** 2026-06-18
- **Status:** Accepted
- **Previous approach:** All fact slides used identical Hero + Support layout
- **Problem:** Identical-looking slides cause carousel fatigue. User complained about "PowerPoint presentation" feel.
- **Decision:** 4 distinct slide types mixed within each carousel:
  - TYPE A (Hero): Large centered headline, white text
  - TYPE B (Stat): Large number in accent color + support below
  - TYPE C (Split): Hero left, support right (asymmetric)
  - TYPE D (Comparison): Accent-colored hero + dividers
- **Reasoning:** Each slide looks different, creating visual movement. Prevents fatigue. Mixed layout forces reader to engage with each slide individually.

---

## D008: Pexels over Unsplash for image sourcing

- **Date:** 2026-06-21
- **Status:** Accepted
- **Previous approach:** No external image sourcing (template-only)
- **Problem:** Need real photographs for geography content. Unsplash and Pexels both offer free APIs.
- **Decision:** Pexels as primary image source. Unsplash as optional secondary for future.
- **Reasoning:** Pexels free tier offers 200 req/hr (sufficient). Better portrait orientation filter. User chose Pexels during discussion.

---

## D009: measureText() for all text layout

- **Date:** 2026-06-18
- **Status:** Accepted
- **Previous approach:** Hardcoded pixel positions for text placement
- **Problem:** Text overlap on different headlines. Dynamic content can't use fixed positions.
- **Decision:** All text placement uses `ctx.measureText()` to verify positions before drawing. Loop-based font sizing (reduce until fits).
- **Reasoning:** Prevents text overlap for any content. Works with any headline length. Adapts dynamically to text dimensions.

---

## D010: Simplified CTA

- **Date:** 2026-06-18
- **Status:** Accepted
- **Previous approach:** Heart emoji + "FOLLOW" + "FOR MORE AMAZING FACTS" + "@DAILYGLOBEFACTS"
- **Problem:** Too much text on CTA slide. Looks cluttered. Heart emoji on old version used system font.
- **Decision:** Just "FOLLOW" + "@DAILYGLOBEFACTS" (2 lines). Heart emoji on photo-based CTA via `\u2764\uFE0F` Unicode.
- **Reasoning:** Instagram-native. Faster to read. Clean and minimal. Users know what "FOLLOW" means.

---

## D011: gpt-5.4-mini with max_completion_tokens

- **Date:** 2026-06-16
- **Status:** Accepted
- **Previous approach:** GPT model with `max_tokens` parameter
- **Problem:** gpt-5.4-mini returns 400 error with `max_tokens` — requires `max_completion_tokens` instead.
- **Decision:** Use `max_completion_tokens` parameter for gpt-5.4-mini. Model configured in Supabase `settings` table (not env var).
- **Reasoning:** API requirement for this model. Settings table allows runtime model changes without code deploy.

---

## D012: Budget control via Supabase settings

- **Date:** 2026-06-16
- **Status:** Accepted
- **Previous approach:** No budget control — unlimited API usage
- **Problem:** OpenAI costs can spiral without limits. No visibility into spending.
- **Decision:** daily_budget_usd = $0.20, monthly_budget_usd = $5.00. `checkBudget()` called before every generation. Telegram notification when exceeded.
- **Reasoning:** Prevents runaway costs. Limits visible via `/budget` command. Sufficient for 1 post/day with GPT-5.4-mini.

---

## D013: Two renderers — template and photo-based

- **Date:** 2026-06-21
- **Status:** Accepted
- **Previous approach:** Single template-based renderer
- **Problem:** Template backgrounds don't work for geography content requiring real photographs. But template still needed for branding consistency option.
- **Decision:** Maintain two renderers:
  - `renderer.ts` — template-based (dark navy + world map)
  - `photo-renderer.ts` — photo-based (Pexels + gradient overlays)
  Both share font registration, text wrapping, and object label logic.
- **Reasoning:** Flexibility to choose per-post. Photo-based for geography, template for other categories. Shared utilities prevent code duplication.

---

## D014: Documentation policy

- **Date:** 2026-06-21
- **Status:** Accepted
- **Previous approach:** Ad-hoc documentation, often outdated
- **Problem:** New AI agents can't understand project state, past decisions, or rejected approaches.
- **Decision:** Maintain three documents continuously:
  - README.md — current state only
  - CHANGELOG.md — all major changes
  - docs/DECISIONS.md — all architectural decisions with reasoning
- **Reasoning:** A new AI agent should read these 3 files and fully understand the project. Decisions record what was tried AND rejected, preventing repeated mistakes.

---

## D015: Separate photoQuery from objectLabel

- **Date:** 2026-06-21
- **Status:** Accepted
- **Previous approach:** Used `object` field directly as Pexels search query
- **Problem:** Abstract object names ("Death Zone", "Afar Triangle", "Northern Lights") return irrelevant photos from Pexels. "Death Zone" returned a desert plain. "Northern Lights" returned a city at night. The object label is what the user reads; the image search query should describe what the photo should show.
- **Decision:** Introduce `photoQuery` field on SlideContent — separate from `object` label. `photoQuery` is what Pexels searches for; `object` is what the user reads. Examples: object="Death Zone" → photoQuery="Mount Everest high altitude camp climbers"; object="Northern Lights" → photoQuery="Iceland aurora borealis northern lights".
- **Reasoning:** Object label provides context to the reader. Photo query provides context to the image search engine. They serve different audiences (human vs API) and should not be forced to be identical. Fallback: if photoQuery fails, use main topic as search query.

---

## D016: SWIPE FOR MORE indicator on intro slide

- **Date:** 2026-06-21
- **Status:** Accepted
- **Previous approach:** No swipe indicator — reader must guess it's a carousel
- **Problem:** First-time visitors may not realize the post is a carousel. No visual cue to encourage swiping.
- **Decision:** Add "SWIPE FOR MORE →" text at bottom-center of intro slide. Style: 16px, 45% white opacity, Montserrat Regular. Should not compete with main headline.
- **Reasoning:** Instagram-native UX pattern. Subtle enough to not distract from the headline, visible enough to communicate carousel format. Encourages swipe-through, which improves completion rate (Instagram algorithm signal).

---

## D017: Portrait orientation for Pexels photos

- **Date:** 2026-06-21
- **Status:** Accepted
- **Previous approach:** Initially tried landscape orientation
- **Problem:** Canvas is 1080×1350 (4:5 portrait ratio). Landscape photos require heavy cropping and lose composition.
- **Decision:** Request `orientation=portrait` from Pexels API. Photos naturally match the canvas aspect ratio with minimal cropping.
- **Reasoning:** Portrait photos fill the 1080×1350 canvas better. Cropping to center is minimal. Better composition for Instagram feed (portrait posts take more screen real estate).

---

## D018: Accent pill badge for topic identity

- **Date:** 2026-06-21
- **Status:** Accepted
- **Previous approach:** 18px accent-colored text label above hero (drawObjectLabel)
- **Problem:** Tiny label easily missed. Users see hero text like "THE DEATH ZONE" but don't immediately connect it to Mount Everest. No visual distinction from body text.
- **Decision:** Replace plain text label with pill-shaped badge: rounded rectangle with 30% accent background, 14px Bold accent text, 95% opacity. Positioned 65px above hero text baseline.
- **Reasoning:** Pill badge is visually distinct from text — eye catches the shape first. Accent color creates immediate topic association. Small enough to not compete with hero, prominent enough to identify subject within 1 second.

---

## D019: Photo diversity per carousel

- **Date:** 2026-06-21
- **Status:** Accepted
- **Previous approach:** Each slide picks first Pexels result independently (could get same photo)
- **Problem:** When multiple slides search for related queries (e.g., "Mount Everest summit" vs "Mount Everest peak"), Pexels returns overlapping results. Duplicate photos make carousel look lazy.
- **Decision:** Track `usedPhotoIds: Set<number>` per carousel. Request 8 results from Pexels, pick first unused photo. Guarantees visual variety across all slides.
- **Reasoning:** Instagram carousels with varied images maintain swipe-through momentum. Each slide should feel like a new visual moment, not a repeat.

---

## D020: Bottom-biased crop for subject framing

- **Date:** 2026-06-21
- **Status:** Accepted
- **Previous approach:** Center-crop portrait photos to 4:5 ratio
- **Problem:** Center-crop includes too much empty sky at top. Subject (mountain, reef, desert) gets pushed to bottom half. Text overlays compete with sky instead of reinforcing subject.
- **Decision:** Shift crop window down by 35% from center (sy = maxSy * 0.65). Redces top sky, keeps more of the primary subject in frame.
- **Reasoning:** Geography photos typically have sky at top, subject at bottom. Cropping from top removes the least interesting part. Text overlays (which sit in the bottom third) reinforce the subject rather than competing with empty sky.
