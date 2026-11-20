# AI_HANDOVER.md — DailyGlobeFacts

> Read this document FIRST before making any changes to this project.
> This is the single source of truth for AI agents.

## Project Overview

**DailyGlobeFacts** — automated Instagram carousel publishing for educational geography content.

**Status:** Paused (2026-11-21) — Railway deployment removed (`railway down`), Supabase project paused (`INACTIVE`), local Windows task `DailyGlobeFactsBot` disabled. Env vars and domain are preserved for resume.
**Instagram:** @daily.globe.facts (reconnect via bot after >60 days pause)
**Deploy:** Railway → https://dailyglobefacts-production.up.railway.app (currently no active deployment)
**Health:** GET /health (offline while paused)

## Architecture

```
Telegram Bot ←→ Express HTTP (port 3000)
  ↓                    ↓
Generate posts      OAuth callback
  ↓                    ↓
Supabase DB ←→ Review → Render → QA → Queue → Publish
  ↓                    ↓                    ↓
OpenAI API      Pexels Photos      Instagram Graph API
```

Single process: Telegram bot (grammy) + Express server + Scheduler (node-cron).

## Generation Pipeline

1. `/generate` → AI creates 3 story variants
2. Weighted scoring selects best (Reveal 35 + Hook 20 + ...)
3. Caption generated using fun_fact as narrative core
4. Music metadata generated (mood, genre, energy 1-5)
5. Country code + flag generated
6. Post saved as `draft`

## Publishing Pipeline

```
📋 Review → ✅ Approve → 🔨 Render → QA Check → 📤 Publish
                                                  or
                                             📅 Put in Queue
```

QA validates: images exist, slide count matches, caption exists, Instagram connected.
Publish Anyway button available to bypass QA.

Queue auto-schedules at 20:00 Berlin time, +1 day per post.
Scheduler auto-publishes every 5 minutes.

## Key Files

| File | Role |
|------|------|
| `src/index.ts` | Entry point, server, scheduler, shutdown |
| `src/modules/generator/prompts.ts` | AI prompts (multi-story, scoring, music) |
| `src/modules/generator/generator.service.ts` | Generation logic |
| `src/modules/carousel/photo-renderer.ts` | Photo carousel renderer |
| `src/modules/carousel/image.service.ts` | Pexels API + quality filter |
| `src/modules/instagram/auth.service.ts` | Token management |
| `src/modules/instagram/publish.service.ts` | IG Graph API carousel publish |
| `src/modules/instagram/validation.service.ts` | Pre-publish QA |
| `src/modules/publisher/queue.service.ts` | Publishing queue |
| `src/modules/scheduler/scheduler.service.ts` | Auto-publish + monitoring |
| `src/modules/scheduler/notification.service.ts` | Telegram alerts |
| `src/modules/telegram/bot.ts` | All bot commands + keyboards |
| `src/modules/content/caption.service.ts` | Caption generation |
| `src/modules/audit/audit.service.ts` | Structured audit logging |

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| OPENAI_API_KEY | Yes | GPT model access |
| SUPABASE_URL | Yes | Database URL |
| SUPABASE_SECRET_KEY | Yes | Service role key |
| TELEGRAM_BOT_TOKEN | Yes | Bot token |
| TELEGRAM_CHAT_ID | Yes | Admin chat |
| TELEGRAM_ALLOWED_USERS | Yes | Comma-separated admin IDs |
| PEXELS_API_KEY | Yes | Photo search (free, 200 req/hr) |
| INSTAGRAM_APP_ID | Yes | Facebook App ID |
| INSTAGRAM_APP_SECRET | Yes | Facebook App Secret |
| OAUTH_REDIRECT_URI | Yes | https://dailyglobefacts-production.up.railway.app/auth/callback |
| OAUTH_STATE_SECRET | Yes | CSRF protection |
| TZ | Yes | Europe/Berlin |
| PORT | No | 3000 (default) |

## Database (Supabase)

| Table | Purpose |
|-------|---------|
| posts | All content (draft→published lifecycle) |
| post_captions | Versioned captions (A/B testing) |
| publish_queue | Ordered scheduling queue |
| generation_logs | Generation batch records |
| publish_logs | Audit trail |
| settings | Key-value config + instagram_auth |

7 migrations: 001-007.

## Pitfalls

1. **Instagram carousel**: ALL images must be children. First image cannot go in parent container's image_url.
2. **Token refresh**: Long-lived tokens expire 60 days. Auto-refresh daily at 03:00.
3. **Pexels photos**: Portrait orientation. Some topics lack good photos. Quality filter excludes selfies/tourists.
4. **Story validation**: Slide 3 (Reveal) must introduce NEW information. Repeating Slide 2 = rejected.
5. **Word truncation**: Use `truncateToWords()` not `substring()` — never cut mid-word.
6. **Orphan lines**: wrapText auto-merges single-character last lines.
7. **OAuth redirect URI**: Must exactly match Meta Developer App settings.
8. **Text handler order**: `bot.on('message:text')` MUST be after all `bot.command()` handlers.
9. **Callback handlers**: Every button callback (`preview:`, `render:`, `caption:`, `force_publish:`, `newimages:`) needs a corresponding `bot.callbackQuery()` handler.
10. **Timezone**: Cron runs in server timezone. TZ=Europe/Berlin on Railway.

## Known Limitations

- Single Instagram account (multi-account architecture ready)
- Pexels photo relevance varies by topic
- IG Graph API in sandbox mode (needs App Review for production)
- Music metadata informational only
- No tests (cleaned for production)
