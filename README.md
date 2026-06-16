# DailyGlobeFacts

Instagram auto-posting system for educational content about amazing facts from around the world.

## Features

- **AI-powered content generation** — GPT-5.4-mini generates facts about countries, geography, history, culture, economy, science, demographics
- **Batch generation** — Generate 1-20 posts at once with diversity control
- **Telegram moderation** — Review, approve, reject posts via Telegram bot
- **Carousel rendering** — Automatic 1080x1080 carousel image generation using node-canvas
- **Budget control** — Daily/monthly spending limits for OpenAI API
- **Supabase Storage** — Carousel images stored in cloud storage
- **Deduplication** — Unique countries and categories per batch

## Tech Stack

- **Runtime:** Node.js 22 + TypeScript
- **AI:** OpenAI API (GPT-5.4-mini)
- **Database:** Supabase (PostgreSQL)
- **Storage:** Supabase Storage
- **Telegram:** grammy
- **Rendering:** node-canvas
- **Queues:** BullMQ + Redis (optional)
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

Edit `.env` with your credentials:

```env
# OpenAI
OPENAI_API_KEY=sk-...

# Supabase
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SECRET_KEY=...

# Telegram
TELEGRAM_BOT_TOKEN=123456:ABC-DEF...
TELEGRAM_CHAT_ID=123456789
TELEGRAM_ALLOWED_USERS=your_user_id
```

### 3. Setup database

Open Supabase SQL Editor and run:

```sql
-- src/db/migrations/001_initial.sql
-- src/db/migrations/002_rls_fix.sql
-- src/db/migrations/003_budget_settings.sql
-- src/db/migrations/004_diversity_settings.sql
```

### 4. Run

```bash
npm run dev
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
