# Architecture

## System Overview

```
┌─────────────┐     ┌──────────────┐     ┌──────────────┐
│  OpenAI API │────▶│   Supabase   │◀────│  Telegram    │
│  (GPT-5.4)  │     │   (DB +     │     │    Bot       │
└─────────────┘     │   Storage)   │     └──────────────┘
                    └──────┬───────┘
                           │
                    ┌──────▼───────┐
                    │   Carousel   │
                    │   Renderer   │
                    │ (node-canvas)│
                    └──────────────┘
                           │
                    ┌──────▼───────┐
                    │   Railway    │
                    │  (24/7)      │
                    └──────────────┘
```

## Data Flow

### 1. Content Generation

```
User: /generate 5
       ↓
Telegram Bot receives command
       ↓
checkBudget() → verify daily/monthly limits
       ↓
generateBatch(5):
  - Query published countries for dedup
  - Query category balance for rotation
  - For each post (parallel):
    - Build prompt with exclusions + story approach
    - Call OpenAI API (GPT-5.4-mini)
    - Parse JSON response
    - Save to Supabase (status: draft)
    - Log token count + cost
  - Save generation_logs entry
       ↓
Bot sends summary + post details to Telegram
```

### 2. Moderation & Rendering

```
User: /preview <post_id>
       ↓
carouselService.renderPreview(postId)
  - Read slides from Supabase
  - Render each slide with node-canvas + template
  - Return Buffer[]
       ↓
Bot sends images to Telegram

User: /approve <post_id> OR /render <post_id>
       ↓
contentService.approve(id) → status: draft → approved
carouselService.buildCarousel(postId):
  - Render all slides using template background
  - Upload to Supabase Storage
  - Update image_urls in post
  - status: approved → rendered
```

### 3. Publishing

```
Instagram Graph API:
  - createMediaContainer (each slide as child)
  - createCarouselContainer
  - publish
       ↓
status: rendered → queued → publishing → published
```

## Story Approach

Each carousel is ONE story around ONE strongest fact:

```
Slide 1 — HOOK (max 8 words, ALL CAPS)
   ↓
Slide 2 — MAIN FACT (explain the core fact)
   ↓
Slide 3 — ESCALATION (make it even more interesting)
   ↓
Slide 4 — COMPARISON (show scale)
   ↓
Slide 5 — MYSTERY (why it matters)
   ↓
Slide 6 — CTA (Follow @DailyGlobeFacts)
```

## Template Design

- **Background:** Dark navy with world map silhouette
- **Branding:** Top-left corner (globe icon + DAILYGLOBEFACTS)
- **CTA:** Bottom — "SWIPE FOR MORE →"
- **Safe zones:** 160px top, 180px bottom, 80px sides
- **Dimensions:** 1080x1350 pixels

## Modules

### `config/`
- `index.ts` — Loads .env, exports typed config object
- `redis.ts` — Redis connection options for BullMQ

### `db/`
- `supabase.ts` — Supabase client with secret key
- `settings.ts` — Settings cache, model/budget/cost helpers

### `modules/content/`
- `content.types.ts` — TypeScript interfaces
- `content.service.ts` — CRUD, status transitions, statistics

### `modules/generator/`
- `prompts.ts` — System + user prompts (story approach)
- `generator.service.ts` — OpenAI API calls, batch generation

### `modules/carousel/`
- `renderer.ts` — Canvas rendering with template background
- `carousel.service.ts` — Build carousel, upload to Storage

### `modules/telegram/`
- `bot.ts` — Grammy bot with all commands

## Deployment

### Railway (Production — currently Paused as of 2026-11-21)

- **URL:** https://dailyglobefacts-production.up.railway.app
- **Service:** DailyGlobeFacts
- **Status:** Paused (active deployment removed via `railway down`; env vars and domain preserved)

### Local Development

```bash
npm run dev  # Development with hot reload
```

### Scheduled Task (Windows — Disabled)

```powershell
# Local Windows task is disabled; enable/start only for local runs
Enable-ScheduledTask -TaskName "DailyGlobeFactsBot"
Start-ScheduledTask -TaskName "DailyGlobeFactsBot"
Stop-ScheduledTask -TaskName "DailyGlobeFactsBot"
```

## Post Lifecycle

```
DRAFT → APPROVED → RENDERED → SCHEDULED → PUBLISHED
  │        │
  │        └→ REJECTED
  │
  └→ FAILED
```

| Status | Description |
|--------|-------------|
| `draft` | Generated, awaiting moderation |
| `approved` | Approved, ready for rendering |
| `rejected` | Rejected by user |
| `rendered` | Carousel images built and uploaded |
| `scheduled` | Scheduled for publication |
| `published` | Published to Instagram |
| `failed` | Publication failed |
