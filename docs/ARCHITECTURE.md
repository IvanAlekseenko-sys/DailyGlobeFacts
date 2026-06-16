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
    - Build prompt with exclusions
    - Call OpenAI API (GPT-5.4-mini)
    - Parse JSON response
    - Save to Supabase (status: draft)
    - Log token count + cost
  - Save generation_logs entry
       ↓
Bot sends summary + post details to Telegram
```

### 2. Moderation

```
User: /preview <post_id>
       ↓
carouselService.renderPreview(postId)
  - Read slides from Supabase
  - Render each slide with node-canvas
  - Return Buffer[]
       ↓
Bot sends images to Telegram

User: /approve <post_id> OR /render <post_id>
       ↓
contentService.approve(id) → status: draft → approved
carouselService.buildCarousel(postId):
  - Render all slides
  - Upload to Supabase Storage
  - Update image_urls in post
  - status: approved → rendered
```

### 3. Publishing (planned)

```
Cron job (12:00 daily)
       ↓
Query posts: status=rendered, scheduled_at <= now()
       ↓
Instagram Graph API:
  - createMediaContainer (each slide)
  - createCarouselContainer
  - publish
       ↓
status: rendered → scheduled → published
```

## Modules

### `config/`
- `index.ts` — Loads .env, exports typed config object
- `redis.ts` — Redis connection options for BullMQ

### `db/`
- `supabase.ts` — Supabase client with service role key
- `settings.ts` — Settings cache, helpers for model, budget, cost calculation
- `migrations/` — SQL files for database schema

### `modules/content/`
- `content.types.ts` — TypeScript interfaces for Post, SlideContent, etc.
- `content.service.ts` — CRUD operations, status transitions, statistics

### `modules/generator/`
- `prompts.ts` — System prompt + user prompt builder
- `generator.service.ts` — OpenAI API calls, batch generation, budget check

### `modules/carousel/`
- `renderer.ts` — Canvas rendering for intro/fact/cta slides
- `carousel.service.ts` — Build carousel, upload to Storage

### `modules/telegram/`
- `bot.ts` — Grammy bot with all commands

## Cron Jobs

| Time | Job | Description |
|------|-----|-------------|
| 00:00 | generate-batch | Generate daily posts |
| 12:00 | publish-ready | Publish rendered posts |

## Queues (BullMQ)

Queues are optional. If `REDIS_URL` is empty, jobs execute directly.

```typescript
// src/queues/index.ts
export const generateQueue = createQueue('generate');
export const carouselQueue = createQueue('carousel');
export const publishQueue = createQueue('publish');
```

## Storage

Supabase Storage bucket: `ig-carousel`

- Public access enabled
- Files stored as: `{batch_id}/{post_id}_slide_{n}.png`
- Images: 1080x1080 PNG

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
| `approved` | Approved by user, ready for rendering |
| `rejected` | Rejected by user |
| `rendered` | Carousel images built and uploaded |
| `scheduled` | Scheduled for publication |
| `published` | Published to Instagram |
| `failed` | Publication failed |
