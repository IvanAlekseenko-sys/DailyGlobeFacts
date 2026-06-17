# DailyGlobeFacts

Instagram auto-posting system for educational content about amazing facts from around the world.

## Features

- **AI-powered content generation** — GPT-5.4-mini generates story-based carousels
- **Story approach** — each carousel is ONE story around ONE strongest fact
- **Template-based design** — consistent visual style using your template
- **Telegram moderation** — review, approve, reject posts via Telegram bot
- **Carousel rendering** — automatic 1080x1350 image generation using node-canvas
- **Budget control** — daily/monthly spending limits for OpenAI API
- **Supabase Storage** — carousel images stored in cloud storage
- **Deduplication** — unique countries and categories per batch

## Tech Stack

- **Runtime:** Node.js 22 + TypeScript
- **AI:** OpenAI API (GPT-5.4-mini)
- **Database:** Supabase (PostgreSQL)
- **Storage:** Supabase Storage
- **Telegram:** grammy
- **Rendering:** node-canvas
- **Queues:** BullMQ + Redis (optional)
- **Deployment:** Railway
- **Logging:** pino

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

Edit `.env` with your credentials (see .env.example for all variables).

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
railway variables set OPENAI_API_KEY=... SUPABASE_URL=... (etc)
```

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

## Content Structure

Each carousel follows a **story approach** (6 slides):

1. **Hook** — Stop the scroll (max 8 words, ALL CAPS)
2. **Main Fact** — Explain the core fact
3. **Escalation** — Make it even more interesting
4. **Comparison** — Show scale through comparison
5. **Mystery** — Why it matters or what's unknown
6. **CTA** — Follow @DailyGlobeFacts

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
│   │   ├── carousel/               # Canvas rendering
│   │   └── telegram/               # Bot commands
│   └── utils/
│       └── logger.ts               # Pino logger
├── assets/
│   └── templates/                  # Background template
├── docker/
│   └── Dockerfile
├── docs/                           # Documentation
└── .env.example
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [AI Context](docs/AI_CONTEXT.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Roadmap](docs/ROADMAP.md)
