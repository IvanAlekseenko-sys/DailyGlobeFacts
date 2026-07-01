# CURRENT_STATE.md — DailyGlobeFacts v1.0

> Last updated: 2026-07-01

## Production Status: ✅ LIVE

- **Deployed**: Railway (https://dailyglobefacts-production.up.railway.app)
- **Instagram**: @daily.globe.facts — Connected, 58 days until token expiry
- **Auto-publish**: Active (every 5 minutes)
- **Token refresh**: Active (daily 03:00)
- **Health check**: https://dailyglobefacts-production.up.railway.app/health

## Database

| Table | Records | Status |
|-------|---------|--------|
| posts | 5 | Real content |
| post_captions | 5 | Versioned captions |
| publish_queue | 0 | Empty (all published) |
| generation_logs | 5 | Generation records |
| publish_logs | 2 | Audit entries |
| settings | 19 | Configuration |

## Migrations Applied

| Migration | Status |
|-----------|--------|
| 001_initial.sql | ✅ |
| 002_rls_fix.sql | ✅ |
| 003_budget_settings.sql | ✅ |
| 004_diversity_settings.sql | ✅ |
| 005_captions.sql | ✅ |
| 006_publish_queue.sql | ✅ |
| 007_music_metadata.sql | ✅ |

## Installed Packages (key)

- grammy 1.44.0 (Telegram bot)
- canvas 3.2.3 (carousel rendering)
- express (HTTP server + OAuth)
- node-cron (scheduler)
- @supabase/supabase-js 2.108.2
- openai 6.42.0
- pino 10.3.1 (logging)

## File Count

- 27 TypeScript source files
- 10 modules (audit, carousel, content, generator, instagram, publisher, scheduler, telegram, routes, server)
- 7 database migrations
- 0 test files (cleaned)
- 0 temp files (cleaned)

## Telegram Bot Commands

- `/start` — Main menu
- `/generate [N]` — Generate posts
- `/help` — Command list
- `/list [status]` — List posts
- `/queue` — Publish queue
- `/preview ID` — Preview slides
- `/render ID` — Build carousel
- `/stats` — Statistics
- `/cost` — OpenAI costs
- `/budget` — Budget limits

## Instagram Connection

- OAuth flow implemented (Meta Login)
- Token: long-lived, 60 days, auto-refresh daily
- Permissions: instagram_basic, instagram_content_publish, pages_show_list, pages_read_engagement
- Business account: @daily.globe.facts
- Page: Daily Globe Facts (ID: 1137456132789997)
- IG Account ID: 17841419196703539

## Content Pipeline

Generation: Multi-story (3 variants) → scoring → best selected
Review: Cover + summary + caption + music metadata
Render: Photo renderer (Pexels) or template renderer
QA: Pre-publish validation (images, caption, IG permissions)
Publish: Instagram Graph API carousel → media ID stored

## Scheduler

- Auto-publish: every 5 minutes
- Monitoring: every hour (warns on empty queue, no upcoming, low count)
- Token refresh: daily at 03:00

## Known Issues (minor)

- Pexels photo relevance varies by topic (some topics get irrelevant photos)
- Single Instagram account only (multi-account architecture ready)
- Instagram Graph API in sandbox mode (limited to test users until App Review)
