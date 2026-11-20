# DailyGlobeFacts

> **Status (2026-11-21):** Paused — Railway active deployment removed, Supabase project paused, and local Windows scheduled task disabled to eliminate idle hosting costs. See [Deployment](docs/DEPLOYMENT.md) to resume.

Instagram auto-posting system for educational geography content — real photographs with text overlays.

## Features

- **Real photography** — Pexels API sources actual location photos (portrait orientation, cached locally)
- **Photo-based rendering** — text overlaid on photos with gradient darkening for readability
- **AI-powered content generation** — GPT-5.4-mini generates documentary-style carousels
- **Instagram publishing** — OAuth connection, carousel publishing via Graph API
- **Telegram bot** — inline keyboards, review, publish, queue management
- **Publishing queue** — scheduled publishing with automatic retry
- **QA validation** — pre-publish checks for images, captions, hashtags, Instagram permissions
- **Audit logging** — structured logs for all critical actions
- **Budget control** — daily/monthly spending limits for OpenAI API
- **Auto-refresh** — Instagram tokens auto-refresh daily

## Tech Stack

- **Runtime:** Node.js 22 + TypeScript
- **AI:** OpenAI API (GPT-5.4-mini)
- **Database:** Supabase (PostgreSQL)
- **Storage:** Supabase Storage (ig-carousel bucket)
- **Telegram:** grammy (inline keyboards, callback queries)
- **Rendering:** node-canvas (native, no browser)
- **Image sourcing:** Pexels API (portrait photos, cached locally)
- **Fonts:** Montserrat ExtraBold/Bold/Regular (bundled TTF)
- **HTTP:** Express (OAuth callback + health check)
- **Deployment:** Railway (Docker multi-stage build)
- **Logging:** pino (structured JSON)

## Architecture

```
Telegram Bot (grammy long-polling)
    ↕
Express HTTP Server (port 3000)
    ├── /health (health check)
    └── /auth/* (Instagram OAuth)

OpenAI API → Content Generation → Supabase DB
                                       ↓
                    Telegram Review → Approve → Render → QA → Publish
                                       ↓                    ↓
                              Rejected/Regenerate    Instagram Graph API
                                                         ↓
                                              Supabase Storage (images)

Scheduler (every 5min):
  Queue → Next scheduled → Validate → Publish → Retry on failure
  Monitor (every hour): warn if queue < 3, no posts tomorrow, empty
```

## Content Pipeline

### Generation
1. `/generate` → OpenAI generates 3 story variants
2. AI scores each variant (Reveal 35 + Hook 20 + Curiosity 15 + ...)
3. Best story selected automatically
4. Captions generated using fun_fact as central narrative
5. Post saved as `draft`

### Review (Telegram)
1. 📋 Review → cover slide + summary + caption
2. ✅ Approve / 🔄 Regenerate / ❌ Reject
3. 📝 Caption / 🔨 Render & Upload

### Publishing
1. QA validation (images, caption, hashtags, Instagram connection)
2. If QA passes → Instagram Graph API carousel publish
3. If QA fails → detailed report to Telegram
4. Retry up to 3 times with exponential backoff

### Scheduled Publishing
1. 🕗 Schedule → pick date/time
2. Scheduler auto-publishes at scheduled time
3. Queue management: reorder, reschedule, remove

## Publishing States

```
draft → approved → rendered → queued → publishing → published
  ↓         ↓         ↓         ↓         ↓
rejected  rejected  failed    failed    failed (retry)
```

## Telegram Commands

| Command | Description |
|---------|-------------|
| `/start` | Main menu with inline keyboard |
| `/generate [count]` | Generate posts |
| `/list [status]` | List posts with numbered selection |
| `/preview <id>` | Preview carousel slides |
| `/render <id>` | Build carousel and upload to Storage |
| `/stats` | Show statistics |
| `/cost` | Show OpenAI expenses |
| `/budget` | Show budget limits |

### Inline Keyboard Actions

| Button | Action |
|--------|--------|
| 📋 Review | Full review page with cover + summary |
| 👁 Preview | Send all slides as images |
| 📝 Caption | Generate/regenerate caption |
| 🔨 Render | Build carousel, upload to Storage |
| ✅ Approve | Mark as approved |
| ❌ Reject | Mark as rejected |
| 📤 Publish | QA validate + publish to Instagram |
| 📅 Queue | View/manage publish queue |

## Queue Management

| Button | Action |
|--------|--------|
| ⬆️ Move Up | Move post earlier in queue |
| ⬇️ Move Down | Move post later in queue |
| 🚀 Publish Now | Publish immediately |
| 🕓 Reschedule | Set new date/time |
| 🗑 Remove | Remove from queue |

## Scheduler

- **Auto-publish:** Every 5 minutes, checks queue for due posts
- **Monitoring:** Every hour, warns if:
  - Queue is empty
  - No posts scheduled for tomorrow
  - Fewer than 3 posts queued
- **Retry:** Exponential backoff (5s → 10s → 20s), max 3 retries
- **Token refresh:** Daily at 03:00, refreshes if < 7 days to expiry

## Health Check

`GET /health` returns:

```json
{
  "status": "ok|degraded",
  "components": {
    "settings": { "status": "ok" },
    "supabase": { "status": "ok" },
    "instagram": { "status": "connected", "detail": "59 days until expiry" }
  }
}
```

## Setup

### Prerequisites
- Node.js 22+
- Supabase account
- Pexels API key (free, 200 req/hr)
- OpenAI API key
- Telegram bot token
- Facebook Developer App (Instagram Graph API)

### Installation
```bash
git clone https://github.com/IvanAlekseenko-sys/DailyGlobeFacts.git
cd DailyGlobeFacts
npm install
cp .env.example .env
# Configure .env
npm run dev
```

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | Yes | OpenAI API key |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Yes | Supabase service role key |
| `TELEGRAM_BOT_TOKEN` | Yes | Telegram bot token |
| `TELEGRAM_CHAT_ID` | Yes | Telegram admin chat ID |
| `TELEGRAM_ALLOWED_USERS` | Yes | Comma-separated Telegram user IDs |
| `PEXELS_API_KEY` | Yes | Pexels API key (free) |
| `INSTAGRAM_APP_ID` | Yes | Facebook Developer App ID |
| `INSTAGRAM_APP_SECRET` | Yes | Facebook Developer App Secret |
| `OAUTH_REDIRECT_URI` | Yes | OAuth callback URL |
| `OAUTH_STATE_SECRET` | Yes | CSRF protection secret |
| `PORT` | No | HTTP server port (default: 3000) |
| `REDIS_URL` | No | Redis for BullMQ (optional) |

### Database Migration
Run migration 006 in Supabase SQL Editor:
```sql
-- See src/db/migrations/006_publish_queue.sql
```

### Instagram Connection
1. Bot → 📸 Instagram → 🔗 Connect Instagram
2. Authorize in Facebook Login
3. Account connected automatically

## Project Structure

```
src/
├── index.ts                          # Entry point + scheduler
├── config/
│   ├── index.ts                      # Environment config
│   └── redis.ts                      # Redis connection (optional)
├── db/
│   ├── supabase.ts                   # Supabase client
│   ├── settings.ts                   # Settings cache
│   └── migrations/                   # SQL migrations (001-006)
├── modules/
│   ├── audit/
│   │   └── audit.service.ts          # Structured audit logging
│   ├── carousel/
│   │   ├── carousel.service.ts       # Template/photo renderer selection
│   │   ├── photo-renderer.ts         # Photo-based carousel renderer
│   │   ├── image.service.ts          # Pexels API + quality filter
│   │   └── renderer.ts              # Template-based renderer
│   ├── content/
│   │   ├── content.service.ts        # CRUD for posts
│   │   ├── content.types.ts          # TypeScript interfaces
│   │   └── caption.service.ts        # Caption generation (v3)
│   ├── generator/
│   │   ├── generator.service.ts      # Multi-story generation
│   │   └── prompts.ts               # Story validation + scoring
│   ├── instagram/
│   │   ├── auth.service.ts           # OAuth token management
│   │   ├── publish.service.ts        # IG Graph API carousel publish
│   │   └── validation.service.ts     # Pre-publish QA checks
│   ├── publisher/
│   │   └── queue.service.ts          # Publishing queue CRUD
│   ├── scheduler/
│   │   ├── scheduler.service.ts      # Auto-publish + monitoring
│   │   └── notification.service.ts   # Telegram notifications
│   └── telegram/
│       └── bot.ts                    # Bot commands + inline keyboards
├── routes/
│   ├── auth.ts                       # Instagram OAuth endpoints
│   └── health.ts                     # Health check with component status
├── server/
│   └── index.ts                      # Express HTTP server
└── utils/
    └── logger.ts                     # Pino logger
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [AI Context](docs/AI_CONTEXT.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Roadmap](docs/ROADMAP.md)
- [Decisions](docs/DECISIONS.md)
- [Changelog](CHANGELOG.md)
