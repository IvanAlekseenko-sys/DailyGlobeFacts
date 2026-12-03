# DailyGlobeFacts

## Project Overview

DailyGlobeFacts is an automated content generation, image rendering, and social media publishing pipeline built with Node.js and TypeScript. It generates educational geography carousel posts, sources real location photography via the Pexels API, renders text overlays onto portrait images using `node-canvas`, and provides an interactive Telegram bot for human-in-the-loop review, approval, scheduling, and Instagram Graph API publishing.

## Key Features

- **AI Content Generation:** Generates multiple story candidates via the OpenAI API, scores them on structured criteria, and produces captions.
- **Photo Sourcing & Rendering:** Fetches portrait photography from the Pexels API (with local caching) and renders readable carousel slides using `node-canvas` with bundled Montserrat fonts and gradient overlays.
- **Telegram Review Workflow:** Interactive bot built with `grammy` supporting inline keyboards for previewing slides, approving, rejecting, regenerating captions/images, and managing the publish queue.
- **Scheduled Publishing & Retry:** Background scheduler checking the queue every 5 minutes with exponential backoff (up to 3 retries), hourly queue monitoring, and daily Instagram OAuth token refresh.
- **Pre-Publish QA & Audit Logging:** Automated validation of images, captions, hashtags, and Instagram permissions before publishing, combined with structured `pino` audit logs and OpenAI API budget limits.
- **Health Check & OAuth Server:** Express HTTP server exposing `GET /health` with component status and `/auth/*` for Instagram OAuth callbacks.

## Technology Stack

- **Runtime & Language:** Node.js 22, TypeScript
- **HTTP & Bot:** Express, grammy (Telegram Bot API)
- **Database & Storage:** Supabase (PostgreSQL + Storage bucket)
- **AI & Media:** OpenAI API, Pexels API, `node-canvas`
- **Logging:** pino (structured JSON)
- **Containerization & Deployment:** Docker (multi-stage build), Railway

## Architecture / Project Structure

```text
Telegram Bot (grammy long-polling)
    ↕
Express HTTP Server (port 3000)
    ├── /health        (component health check)
    └── /auth/*        (Instagram OAuth callback)

OpenAI API -> Content Generation -> Supabase PostgreSQL
                                        ↓
                   Telegram Review -> Approve -> Render -> QA -> Publish
                                        ↓                         ↓
                             Reject / Regenerate         Instagram Graph API
                                                                  ↓
                                                      Supabase Storage (slides)
```

```text
src/
├── index.ts                     # Application entry point & scheduler startup
├── config/                      # Environment configuration & optional Redis
├── db/                          # Supabase client, settings cache, SQL migrations (001-007)
├── modules/
│   ├── audit/                   # Structured audit logging
│   ├── carousel/                # Photo sourcing, quality filtering, canvas rendering
│   ├── content/                 # Post CRUD, TypeScript types, caption generation
│   ├── generator/               # Multi-story generation & scoring prompts
│   ├── instagram/               # OAuth token lifecycle, publishing, pre-publish QA
│   ├── publisher/               # Publishing queue management
│   ├── scheduler/               # Auto-publish loop, monitoring & notifications
│   └── telegram/                # Bot commands & inline keyboard handlers
├── routes/                      # Express /health and /auth routes
├── server/                      # Express server setup
└── utils/                       # Logger utilities
```

## Installation and Setup

### Prerequisites

- Node.js 22+
- Supabase project (PostgreSQL + Storage)
- API credentials for OpenAI, Pexels, Telegram Bot (`@BotFather`), and a Meta Developer App (Instagram Graph API)

### Local Setup

```bash
git clone https://github.com/IvanAlekseenko-sys/DailyGlobeFacts.git
cd DailyGlobeFacts
npm install
cp .env.example .env
# Edit .env with your own credentials
npm run dev
```

### Database Migrations

Apply the SQL migrations in `src/db/migrations/` (001–007) to your Supabase PostgreSQL database before starting the service.

### Docker

The repository includes a multi-stage `Dockerfile` for containerized deployment.

## Configuration

Configure the following environment variables in `.env` (see `.env.example`):

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | Yes | OpenAI API key for content generation |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Yes | Supabase service role key |
| `TELEGRAM_BOT_TOKEN` | Yes | Telegram bot token from `@BotFather` |
| `TELEGRAM_CHAT_ID` | Yes | Admin Telegram chat ID |
| `TELEGRAM_ALLOWED_USERS` | Yes | Comma-separated list of authorized Telegram user IDs |
| `PEXELS_API_KEY` | Yes | Pexels API key for location photography |
| `INSTAGRAM_APP_ID` | Yes | Meta Developer App ID |
| `INSTAGRAM_APP_SECRET` | Yes | Meta Developer App Secret |
| `OAUTH_REDIRECT_URI` | Yes | Public OAuth callback URL (`/auth/callback`) |
| `OAUTH_STATE_SECRET` | Yes | Secret used for OAuth CSRF state protection |
| `PORT` | No | HTTP server port (default: `3000`) |
| `REDIS_URL` | No | Optional Redis connection URL |

Never commit `.env` or real tokens to version control.

## Current Status

**Feature-complete; production deployment currently paused (since 2026-11-21).**

The Railway deployment, Supabase project, and local scheduled task were intentionally paused to avoid idle hosting costs. All source code, SQL migrations (001–007), Docker configuration, and documentation remain intact and ready to redeploy when needed.

Additional project documentation is available in `docs/` (`ARCHITECTURE.md`, `DATABASE.md`, `DEPLOYMENT.md`, `DECISIONS.md`, `ROADMAP.md`) and `CHANGELOG.md`.

## AI-assisted Development

This project was developed with the support of AI assistants and coding agents. System architecture, workflow design, API integrations, database migrations, debugging, deployment configuration, and operational decisions were directed, tested, and verified manually.
