# Changelog

All notable changes to DailyGlobeFacts.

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
