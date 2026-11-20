# Changelog

All notable changes to DailyGlobeFacts.

## [1.0.1] — 2026-11-21 (Infrastructure Pause)

### Changed
- **Production paused** — removed active Railway deployment (`railway down`), paused Supabase project (`INACTIVE`), and disabled local Windows scheduled task `DailyGlobeFactsBot` to stop idle compute/memory usage while preserving all environment variables, domain, and database state
- **Documentation updated** — synced `CURRENT_STATE.md`, `AI_HANDOVER.md`, `README.md`, `docs/DEPLOYMENT.md`, `docs/ROADMAP.md`, and `docs/ARCHITECTURE.md` with paused status and resume steps

## [1.0.1] — 2026-07-11

### Fixed
- **Caption callback handler** — inline button "📝 Caption" was missing its callback handler, so clicking did nothing
- **/help command** — was registered after `bot.on('message:text')` and never triggered; moved before text handler
- **New Images button** — photos weren't actually changing because Pexels returns same results; added random offset to photo selection
- **Timezone** — hardcoded `Europe/Moscow` in queue.service.ts; changed to read from config (`Europe/Berlin`)
- **Category rotation** — `/generate 1` always picked "geography"; now excludes the most-used category from DB
- **Queue monitoring** — was hourly, changed to twice daily (12:00 + 18:00); fixed low-queue warning counting `upcoming` instead of `queued`
- **Queue button limit** — only showed buttons for first 5 queue items; now shows all
- **Hashtag dedup** — published captions contained hashtags twice (from AI + from buildCaption); now checks before appending
- **Scheduler auto-render** — posts queued without images now auto-render before QA validation
- **Reschedule** — no longer tracked which queue entry to update; added state tracking per user
- **Telegram menu** — registered only 6 of 11 commands; now all 11 registered
- **Dead code cleanup** — removed unused BullMQ queues module

## [0.6.0] — 2026-06-30

### Added
- **Publishing Queue** (`queue.service.ts`) — ordered queue with position, scheduling, move up/down, reschedule, remove
- **Scheduler** (`scheduler.service.ts`) — auto-publish every 5min, queue monitoring every hour
- **Notifications** (`notification.service.ts`) — Telegram alerts for generated, QA failed, published, failed, retries, queue warnings
- **QA Validation** (`validation.service.ts`) — pre-publish checks: caption, hashtags, images, slide count, Instagram connection
- **Audit Logging** (`audit.service.ts`) — structured logs for generation, QA, approval, render, publish, Instagram events
- **Health Check** — detailed component status: Supabase, settings, Instagram token
- **Retry Logic** — exponential backoff (5s → 10s → 20s), max 3 retries
- **Graceful Shutdown** — SIGTERM/SIGINT handlers
- **Queue UI** — 📅 Queue button, list with positions, Move Up/Down, Publish Now, Reschedule, Remove
- **DB Migration 006** — publish_queue table

### Changed
- **Instagram OAuth** — proper Meta OAuth flow with token exchange
- **Carousel publishing** — all slides as children (fixed first-slide-missing bug)
- **Health endpoint** — returns component status (503 if degraded)
- **Main menu** — added Queue button, removed Categories button

### Fixed
- **Redis crash** — null-safe when REDIS_URL not set
- **CSRF secret** — removed hardcoded default
- **Word truncation** — truncateToWords prevents mid-word cutoff (Volca→Volcano)
- **Orphan lines** — wrapText merges single-character last lines
- **Console in production** — replaced console.warn/error with pino logger

### Removed
- 14 test scripts, 12 preview directories, temp cache files
- Hardcoded CSRF secret default

## [0.5.0] — 2026-06-23

### Added
- **Photo renderer wired into bot** — `carousel.service.ts` now uses `renderPhotoCarousel` when `PEXELS_API_KEY` is set; falls back to template renderer
- **Telegram inline keyboard buttons** — `/start` shows main menu with Generate, List, Stats, Cost, Budget, Categories buttons
- **Numbered post selection** — `/list` shows numbered buttons (1-10) — tap to select, no UUID copying needed on mobile
- **Post action buttons** — each post gets Preview, Render, Approve, Reject inline buttons
- **Bot menu commands** — registered via `setMyCommands` — "/" button shows command list in chat
- **PEXELS_API_KEY** added to Railway variables

### Changed
- **Location name as content, not metadata** — intro slide: 28px bold accent text (NOT a pill badge); hierarchy: LOCATION → HOOK → support
- **Fact slides: no pill badge** — clean hero + support layout; viewer already knows the subject from slide 1
- **Documentary-style headlines** — prompts rewritten for curiosity-driven, evocative hooks (BAD: "Stone Needles" → GOOD: "WHERE ROCKS GROW LIKE TREES")
- **Stronger topic exclusion** — `getExistingTopics()` fetches all non-rejected topics; prompt shows `DO NOT USE` list; topic uniqueness validated after generation
- **Photo quality filter** — `EXCLUDED_PATTERNS` rejects airplane windows, selfies, interiors, tourists, road signs, stock watermarks
- **Globe icon restored** — canvas-drawn outline globe (circle + equator + meridian), works on Linux
- **Location pill removed from fact slides** — no repeated metadata tags; premium documentary feel

### Fixed
- **Duplicate topic generation** — 3x `/generate` producing same Danakil Depression; fixed with global topic exclusion + post-generation validation
- **Emoji rendering on Linux** — removed non-renderable `🌍` emoji from branding; replaced with canvas-drawn globe
- **`/list` missing IDs** — added post IDs to list output for easier copy-paste
- **`carousel.service.ts` using template renderer** — now uses photo renderer when Pexels key available

## [0.4.1] — 2026-06-21

### Added
- **`photoQuery` field** on SlideContent — separate search query for Pexels from object label. Object label is what user reads; photoQuery is what Pexels searches for. Fallback to main topic if photoQuery fails.
- **SWIPE FOR MORE → indicator** on intro slides — subtle 16px text at 45% opacity, bottom-center. Encourages carousel swipe-through.
- **Accent pill badge** — topic identity upgraded from tiny 18px label to rounded pill with accent background (30% opacity) and bold text (14px). Visually recognizable on every slide.
- **Photo diversity tracking** — `usedPhotoIds: Set<number>` ensures no duplicate photos within a single carousel. Picks next unique photo from 8 search results.
- **Bottom-biased crop** — portrait photos cropped 65% from top to reduce empty sky, maximize subject framing.
- **Validation carousels** — 6 topics tested (Lake Baikal, Sahara, Iceland, Everest, Great Barrier Reef, Danakil Depression) with 30 slides total.

### Changed
- Photo search enrichment improved — abstract terms ("death zone", "afar triangle") now fallback to main topic query
- Documentation policy established — README.md (current state), CHANGELOG.md (changes), docs/DECISIONS.md (architectural decisions with reasoning)

## [0.4.0] — 2026-06-21

### Added
- **Photo-based renderer** (`photo-renderer.ts`) — real photographs as carousel backgrounds with gradient overlays for text readability
- **Pexels API integration** (`image.service.ts`) — searches by location name, downloads portrait photos, caches locally in `assets/cache/pexels/`
- **Smart search query enrichment** — adds "landscape aerial", "desert", "traditional africa" suffixes based on query type and category
- **Object label on every slide** — small accent-colored text identifying the subject above the hero headline; user never guesses the topic
- **`PEXELS_API_KEY` environment variable** — free tier (200 req/hr) sufficient for carousel generation

### Changed
- Template renderer (`renderer.ts`) updated with object label support across all slide types
- Slide content type (`content.types.ts`) now includes optional `object` field
- Prompts updated to generate `object` field in slide JSON

### Fixed
- CTA slide rendering on top of previous slide's text — now uses clean gradient buffer
- Object label overlapping hero text — increased gap to 40px

## [0.3.0] — 2026-06-18

### Added
- **4 slide types** — Hero (A), Stat (B), Split (C), Comparison (D) for visual variety
- **Visual elements** — scale indicators, number badges, dividers, heart emoji on CTA
- **Country map markers** — 45+ country coordinates for glowing dot indicators
- **CTA simplified** — just "FOLLOW" + "@DAILYGLOBEFACTS" (2 lines, minimal)
- **Accent color system** — category-based colors applied selectively to emphasis text
- **Quality scoring** — `validateCarouselQuality()` scores 0-100 based on emphasis variety, numbers, comparisons, text length

### Changed
- **HERO + SUPPORT format** — hero (emphasis field, ExtraBold 72px) above support (text field, Regular 36px)
- **Content approach** — story-based (ONE story, ONE strongest fact) instead of 5 random facts
- **Font system** — all fonts bundled as TTF in `assets/fonts/`, registered via `registerFont()` (no system Arial)
- **Hook slide** — dynamic font sizing (80px → 36px) prevents overflow on long headlines
- **Emoji stripping** — targeted Unicode range regex preserves apostrophes, dashes, quotes
- **Flag emoji fix** — `\u2764\uFE0F` renders correctly in node-canvas

### Fixed
- Text overlap in slides — rewrote renderer with fixed grid layout + `measureText()`
- Canvas buffer reuse bug — fresh `createCanvas()` per slide prevents scrambled renders
- Bot UUID parsing — strip "ID: " prefix from Telegram paste input
- Hook slide font overflow — dynamic sizing with measureText() loop
- `renderSlide()` async — missing await caused TypeScript build failure
- `body NOT NULL` — generator uses `description || body || ''` fallback

## [0.2.0] — 2026-06-16

### Added
- **Railway deployment** — Docker multi-stage build, auto-deploy on push to main
- **Bot process persistence** — deployed to Railway (bash tool kills local processes)
- **Supabase Storage** — `ig-carousel` bucket for carousel image hosting
- **Budget control** — daily ($0.20) and monthly ($5.00) spending limits
- **Generation logs** — cost tracking per batch (model, tokens, cost, prompt_version)
- **Category rotation** — balanced category distribution across batches
- **Country deduplication** — exclude published countries from generation

### Changed
- Model config moved from env var to Supabase `settings` table (runtime-changeable)
- Default model: `gpt-5.4-mini` (uses `max_completion_tokens`, NOT `max_tokens`)

## [0.1.0] — 2026-06-14

### Added
- **Initial project setup** — Node.js + TypeScript + Supabase + Telegram bot
- **OpenAI content generation** — batch post generation with GPT
- **Telegram moderation** — `/generate`, `/list`, `/approve`, `/reject` commands
- **Carousel rendering** — basic template-based 1080x1350 image generation
- **Database schema** — posts, settings, generation_logs tables
- **RLS policies** — Supabase Row Level Security with service_role bypass
- **Migrations** — 001_initial, 002_rls_fix, 003_budget_settings, 004_diversity_settings
