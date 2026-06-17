# Deployment

## Current Infrastructure

| Сервис | Статус | URL |
|--------|--------|-----|
| GitHub | ✅ Подключён | https://github.com/IvanAlekseenko-sys/DailyGlobeFacts |
| Supabase | ✅ Подключён | https://hhuaasnifaywkollvxsb.supabase.co |
| OpenAI | ✅ Подключён | GPT-5.4-mini |
| Telegram | ✅ Подключён | @DailyGlobeFactsBot |
| Railway | ✅ Деплой | https://respectful-happiness.up.railway.app |
| Instagram | ⏳ Не подключён | — |
| Redis | ⏳ Не подключён | — |

## Railway Deployment

### Project
- **Name:** respectful-happiness
- **URL:** https://respectful-happiness.up.railway.app
- **Status:** Online, 24/7

### Environment Variables

```
OPENAI_API_KEY=sk-...
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SECRET_KEY=...
SUPABASE_STORAGE_BUCKET=ig-carousel
TELEGRAM_BOT_TOKEN=...
TELEGRAM_CHAT_ID=...
TELEGRAM_ALLOWED_USERS=...
NODE_ENV=production
PORT=3000
LOG_LEVEL=info
TZ=Europe/Moscow
```

### Commands

```bash
# Login
railway login

# Initialize project
railway init

# Set variables
railway variables set KEY=VALUE

# Check status
railway status

# View logs
railway logs

# Redeploy
railway up
```

## Local Development

### Start Bot (Windows)

```powershell
# Bot runs as Scheduled Task
Start-ScheduledTask -TaskName "DailyGlobeFactsBot"

# Or run directly
npm run dev
```

### Stop Bot

```powershell
Stop-ScheduledTask -TaskName "DailyGlobeFactsBot"
```

## Environment Variables

```env
# OpenAI (required)
OPENAI_API_KEY=sk-...
OPENAI_MAX_TOKENS=2000

# Supabase (required)
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SECRET_KEY=...
SUPABASE_STORAGE_BUCKET=ig-carousel

# Redis (optional for MVP)
REDIS_URL=

# Instagram (planned)
INSTAGRAM_ACCESS_TOKEN=
INSTAGRAM_BUSINESS_ACCOUNT_ID=

# Telegram (required)
TELEGRAM_BOT_TOKEN=...
TELEGRAM_CHAT_ID=...
TELEGRAM_ALLOWED_USERS=...

# App
NODE_ENV=production
PORT=3000
LOG_LEVEL=info
TZ=Europe/Moscow
```

## Setup Instructions

### 1. Supabase

1. Create project at https://supabase.com
2. Run migrations in SQL Editor
3. Copy credentials to .env

### 2. Telegram Bot

1. Message @BotFather
2. Create new bot
3. Copy token to .env
4. Send /start to get chat_id

### 3. OpenAI

1. Go to https://platform.openai.com/api-keys
2. Create new key
3. Add to .env

### 4. Railway

```bash
railway login
railway init
railway variables set OPENAI_API_KEY=... (all vars)
```

## Monitoring

- **Logs:** `railway logs`
- **Status:** `railway status`
- **Costs:** `/cost` command in Telegram
- **Budget:** `/budget` command in Telegram
