# DailyGlobeFacts

Instagram auto-posting system for educational geography content — real photographs with text overlays.

## Features

- **Real photography** — Pexels API sources actual location photos (AI-generated fallback)
- **Photo-based rendering** — text overlaid on photos with gradient darkening for readability
- **Template-based rendering** — alternative dark navy + world map template
- **AI-powered content generation** — GPT-5.4-mini generates story-based carousels
- **Telegram moderation** — review, approve, reject posts via Telegram bot
- **Budget control** — daily/monthly spending limits for OpenAI API
- **Supabase Storage** — carousel images stored in cloud storage
- **Deduplication** — unique countries and categories per batch
- **Object label on every slide** — two-level hierarchy: subject identifier + hero headline

## Tech Stack

- **Runtime:** Node.js 22 + TypeScript
- **AI:** OpenAI API (GPT-5.4-mini)
- **Database:** Supabase (PostgreSQL)
- **Storage:** Supabase Storage (ig-carousel bucket)
- **Telegram:** grammy
- **Rendering:** node-canvas (native, no browser)
- **Image sourcing:** Pexels API (portrait photos, cached locally)
- **Fonts:** Montserrat ExtraBold/Bold/Regular (bundled TTF)
- **Deployment:** Railway (Docker multi-stage build)
- **Logging:** pino

## Content Strategy

Each carousel covers ONE location with ONE story (6 slides):

1. **Hook** — curiosity-driven headline (2-5 words, ALL CAPS)
2. **Fact slides (×4)** — object label + hero headline + support sentence
3. **CTA** — FOLLOW @DAILYGLOBEFACTS

Content rules:
- Always identify the subject with an object label
- Hero text: specific numbers, records, surprising facts
- Support text: one sentence explanation
- No generic facts — every slide must trigger "I didn't know that"
- Categories: geography, history, culture, economy, science, demography, records

## Carousel Design

### Photo-based (primary)
- Real photographs from Pexels API as background
- Gradient overlays (top + bottom) for text readability
- Object label: small, accent color, above hero headline
- Hero headline: ExtraBold 64-80px, white
- Support text: Regular 30px, 80% white opacity
- Slide counter: bottom-right, 35% opacity
- Branding: top-left, 80% opacity

### Template-based (alternative)
- Dark navy (#0d1b2a) + world map silhouette
- Same text hierarchy as photo-based

## Quick Start

### 1. Clone and install

```bash
git clone https://github.com/IvanAlekseenko-sys/DailyGlobeFacts.git
cd DailyGlobeFacts
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Required keys:
- `OPENAI_API_KEY` — GPT content generation
- `SUPABASE_URL` / `SUPABASE_SECRET_KEY` — database
- `TELEGRAM_BOT_TOKEN` — moderation bot
- `PEXELS_API_KEY` — real photography (free tier: 200 req/hr)

### 3. Setup database

Open Supabase SQL Editor and run migrations in order:
1. `src/db/migrations/001_initial.sql`
2. `src/db/migrations/002_rls_fix.sql`
3. `src/db/migrations/003_budget_settings.sql`
4. `src/db/migrations/004_diversity_settings.sql`

### 4. Run locally

```bash
npm run dev
```

### 5. Deploy to Railway

```bash
railway login
railway init
railway variables set OPENAI_API_KEY=... SUPABASE_URL=... PEXELS_API_KEY=...
```

Auto-deploys on git push to `main`.

## Telegram Commands

| Command | Description |
|---------|-------------|
| `/start` | Show help |
| `/generate [count]` | Generate posts (default: 1) |
| `/list` | List draft posts |
| `/list rendered` | List ready-to-publish posts |
| `/preview <id>` | Preview carousel slides |
| `/render <id>` | Build carousel and upload to Storage |
| `/stats` | Show statistics |
| `/categories` | Show category balance |
| `/cost` | Show OpenAI expenses |
| `/budget` | Show budget limits |

## Project Structure

```
DailyGlobeFacts/
├── src/
│   ├── index.ts                    # Entry point
│   ├── config/
│   │   ├── index.ts                # Environment config
│   │   └── redis.ts                # Redis connection
│   ├── db/
│   │   ├── supabase.ts             # Supabase client
│   │   ├── settings.ts             # Settings cache + helpers
│   │   └── migrations/             # SQL migrations
│   ├── modules/
│   │   ├── content/                # CRUD for posts
│   │   ├── generator/              # OpenAI generation
│   │   ├── carousel/
│   │   │   ├── renderer.ts         # Template-based renderer
│   │   │   ├── photo-renderer.ts   # Photo-based renderer
│   │   │   └── image.service.ts    # Pexels API integration
│   │   └── telegram/               # Bot commands
│   └── utils/
│       └── logger.ts               # Pino logger
├── assets/
│   ├── templates/                  # Background template (bg-template.png)
│   ├── fonts/                      # Montserrat TTF files
│   └── cache/pexels/               # Cached photos from Pexels
├── docker/
│   └── Dockerfile
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── AI_CONTEXT.md
│   ├── DEPLOYMENT.md
│   ├── ROADMAP.md
│   └── DECISIONS.md               # Architectural decisions log
└── CHANGELOG.md
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [AI Context](docs/AI_CONTEXT.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Roadmap](docs/ROADMAP.md)
- [Decisions](docs/DECISIONS.md) — all architectural decisions with reasoning
- [Changelog](CHANGELOG.md)
