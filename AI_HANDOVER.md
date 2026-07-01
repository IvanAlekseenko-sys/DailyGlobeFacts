# AI_HANDOVER.md — DailyGlobeFacts v1.0

> This document is the single source of truth for AI agents working on this project.
> Read this FIRST before making any changes.

## Project Overview

DailyGlobeFacts is an automated Instagram carousel publishing system for educational geography content. It generates, reviews, renders, and publishes photo-based carousels to Instagram — all managed through a Telegram bot.

**Status:** Production v1.0 — Reference Implementation
**Deployed:** Railway (https://dailyglobefacts-production.up.railway.app)
**Instagram:** @daily.globe.facts (Business account, connected via OAuth)
**Last updated:** 2026-07-01

## Architecture

```
┌─────────────────────────────────────────────┐
│              Telegram Bot (grammy)           │
│  Commands: /start /generate /list /queue    │
│  Inline keyboards for all actions           │
└────────────────┬────────────────────────────┘
                 │
┌────────────────▼────────────────────────────┐
│           Express HTTP Server (3000)         │
│  /health — component status check           │
│  /auth/* — Instagram OAuth flow             │
└────────────────┬────────────────────────────┘
                 │
┌────────────────▼────────────────────────────┐
│           Content Pipeline                   │
│  Generate → Review → Render → QA → Publish  │
└────────────────┬────────────────────────────┘
                 │
┌────────────────▼────────────────────────────┐
│              Supabase (PostgreSQL)           │
│  posts, post_captions, publish_queue,       │
│  generation_logs, publish_logs, settings    │
└────────────────┬────────────────────────────┘
                 │
┌────────────────▼────────────────────────────┐
│        Instagram Graph API                   │
│  Carousel publishing via page token         │
└─────────────────────────────────────────────┘

Scheduler (every 5min): auto-publish queued posts
Token refresh (daily 03:00): keeps IG token alive
```

## Generation Pipeline

1. `/generate` → Multi-story generation (3 variants A/B/C)
2. AI scores each variant (Reveal 35 + Hook 20 + Curiosity 15 + ...)
3. Best story selected automatically
4. Story validation: no repetition, reveal must be surprising
5. Caption generated with fun_fact as central narrative
6. Music metadata generated (mood, genre, energy)
7. Country code + flag generated
8. Post saved as `draft`

## Publishing Pipeline

1. 📋 Review → cover slide + summary + caption + music
2. ✅ Approve → status = approved
3. 🔨 Render → carousel images uploaded to Supabase Storage
4. 🔍 QA Validation → checks images, caption, hashtags, IG permissions
5. 📤 Publish → Instagram Graph API carousel publish
6. ✅ Published → instagram_media_id stored

Alternative: 🚀 Publish Anyway bypasses QA (for manual override)

## Content Generation

- **Multi-story**: 3 variants generated, best selected
- **Story structure**: Hook → Setup → Reveal → Explanation → CTA
- **Scoring**: Reveal 35pts (most important) + Hook 20 + Curiosity 15 + Flow 10 + Memorability 10 + Uniqueness 5 + Caption Potential 5
- **Caption**: Built around fun_fact, includes country flag emoji
- **Music metadata**: mood, genre, keywords, energy (1-5) — informational only

## Photo System

- **Pexels API** for real photographs (portrait orientation)
- **Cache**: `assets/cache/pexels/` — cached after first download
- **Quality filter**: excludes selfies, tourists, airplane windows, stock watermarks
- **Diversity**: unique photos per carousel (usedPhotoIds tracking)
- **Bottom-biased crop**: reduces empty sky, maximizes subject
- **Fallback**: solid dark background if no photo found

## Telegram Commands

| Command | Description |
|---------|-------------|
| `/start` | Main menu with inline keyboard |
| `/generate [N]` | Generate N posts |
| `/help` | All commands with descriptions |
| `/list [status]` | List posts (draft, rendered, etc.) |
| `/queue` | Publish queue management |
| `/preview ID` | Preview carousel slides |
| `/render ID` | Build carousel + upload |
| `/stats` | Statistics by status |
| `/cost` | OpenAI expenses |
| `/budget` | Budget limits |
| `/categories` | Category balance |

## Key Files

| File | Purpose |
|------|---------|
| `src/index.ts` | Entry point, server, scheduler |
| `src/modules/generator/prompts.ts` | AI prompts (story generation, scoring) |
| `src/modules/generator/generator.service.ts` | Multi-story generation logic |
| `src/modules/carousel/photo-renderer.ts` | Photo-based carousel renderer |
| `src/modules/instagram/publish.service.ts` | Instagram Graph API carousel publish |
| `src/modules/instagram/auth.service.ts` | Token management, refresh |
| `src/modules/instagram/validation.service.ts` | Pre-publish QA checks |
| `src/modules/publisher/queue.service.ts` | Publishing queue |
| `src/modules/scheduler/scheduler.service.ts` | Auto-publish + monitoring |
| `src/modules/telegram/bot.ts` | All bot commands + keyboards |
| `src/modules/content/caption.service.ts` | Caption generation |
| `src/routes/auth.ts` | Instagram OAuth flow |

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | Yes | OpenAI API key |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Yes | Supabase service role key |
| `TELEGRAM_BOT_TOKEN` | Yes | Telegram bot token |
| `TELEGRAM_CHAT_ID` | Yes | Admin chat ID |
| `TELEGRAM_ALLOWED_USERS` | Yes | Comma-separated user IDs |
| `PEXELS_API_KEY` | Yes | Pexels API key (free) |
| `INSTAGRAM_APP_ID` | Yes | Facebook App ID |
| `INSTAGRAM_APP_SECRET` | Yes | Facebook App Secret |
| `OAUTH_REDIRECT_URI` | Yes | `https://dailyglobefacts-production.up.railway.app/auth/callback` |
| `OAUTH_STATE_SECRET` | Yes | CSRF protection (random 64-char) |

## Database Tables

| Table | Purpose |
|-------|---------|
| `posts` | All content (draft→published lifecycle) |
| `post_captions` | Versioned captions for A/B testing |
| `publish_queue` | Ordered queue with scheduling |
| `generation_logs` | Generation batch records |
| `publish_logs` | Audit trail for all actions |
| `settings` | Key-value config (includes instagram_auth) |

## Known Limitations

1. **Photo relevance**: Free Pexels API doesn't support negative keywords. Some topics get irrelevant photos.
2. **Single account**: Only one Instagram Business account supported. Multi-account architecture ready but not implemented.
3. **No App Review**: Instagram Graph API in sandbox mode — limited to test users until App Review approved.
4. **Music metadata**: Informational only — no integration with music providers.
5. **Caption quality**: Depends on GPT output quality. Multi-story scoring helps but not guaranteed.

## Technical Debt

- `validateCarouselQuality()` in renderer.ts is unused dead code
- `loadAndCropPhoto()` in image.service.ts is unused (crop logic in addGradientOverlay)
- `getPhotoForSlide()` in image.service.ts is unused
- Test scripts removed but may be needed for future development

## Pitfalls to Avoid

1. **Instagram carousel**: ALL images MUST be children — first image cannot go in parent container's `image_url`
2. **Token refresh**: Long-lived tokens expire in 60 days. Auto-refresh daily. If expired, user must reconnect.
3. **Pexels photos**: Portrait orientation only. Some topics lack good photos. Quality filter is essential.
4. **Story validation**: Slide 3 (Reveal) must introduce NEW information. If it repeats Slide 2, story is rejected.
5. **Word truncation**: Use `truncateToWords()` not `substring()` — never cut mid-word.
6. **Orphan lines**: wrapText merges single-character last lines automatically.
7. **OAuth redirect URI**: Must exactly match Meta Developer App settings (including protocol).
8. **Text handler order**: `bot.on('message:text')` must be AFTER all `bot.command()` handlers in grammy.
