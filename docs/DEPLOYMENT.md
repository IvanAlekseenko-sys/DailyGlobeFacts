# Deployment

## Current Infrastructure

| Сервис | Статус | URL |
|--------|--------|-----|
| GitHub | ✅ Подключён | https://github.com/IvanAlekseenko-sys/DailyGlobeFacts |
| Supabase | ✅ Подключён | https://hhuaasnifaywkollvxsb.supabase.co |
| OpenAI | ✅ Подключён | GPT-5.4-mini |
| Telegram | ✅ Подключён | @DailyGlobeFactsBot |
| Railway | ⏳ Не подключён | — |
| Instagram | ⏳ Не подключён | — |
| Redis | ⏳ Не подключён | — |

## Environment Variables

```env
# OpenAI
OPENAI_API_KEY=sk-...
OPENAI_MAX_TOKENS=2000

# Supabase
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SECRET_KEY=...
SUPABASE_STORAGE_BUCKET=ig-carousel

# Redis (optional for MVP)
REDIS_URL=

# Instagram (not yet)
INSTAGRAM_ACCESS_TOKEN=
INSTAGRAM_BUSINESS_ACCOUNT_ID=
INSTAGRAM_APP_ID=
INSTAGRAM_APP_SECRET=

# Telegram
TELEGRAM_BOT_TOKEN=...
TELEGRAM_CHAT_ID=...
TELEGRAM_ALLOWED_USERS=...

# App
NODE_ENV=development
PORT=3000
LOG_LEVEL=info
TZ=Europe/Moscow
```

## Setup Instructions

### 1. Supabase

1. Create project at https://supabase.com
2. Go to SQL Editor
3. Run migrations in order:
   - `src/db/migrations/001_initial.sql`
   - `src/db/migrations/002_rls_fix.sql`
   - `src/db/migrations/003_budget_settings.sql`
   - `src/db/migrations/004_diversity_settings.sql`
4. Copy URL and keys to .env

### 2. Telegram Bot

1. Message @BotFather on Telegram
2. Create new bot: `/newbot`
3. Name: `DailyGlobeFactsBot`
4. Copy token to .env
5. Send `/start` to bot to get chat_id
6. Add chat_id to .env

### 3. OpenAI

1. Go to https://platform.openai.com/api-keys
2. Create new key
3. Add to .env as `OPENAI_API_KEY`

### 4. Local Run

```bash
npm install
npm run dev
```

### 5. Railway (when ready)

1. Connect GitHub repo
2. Add Redis service
3. Set all env vars
4. Deploy

### 6. Instagram (when ready)

1. Create Facebook Developer App
2. Connect Instagram Business Account
3. Generate long-lived token
4. Add to .env

## Commands

```bash
npm run dev          # Development with hot reload
npm run build        # Build TypeScript
npm start            # Production start
npm run typecheck    # Type checking
```

## Telegram Commands

```
/start       — Help
/generate N  — Generate N posts (1-20)
/list        — List draft posts
/preview ID  — Preview carousel
/render ID   — Build carousel
/stats       — Statistics
/categories  — Category balance
/cost        — OpenAI expenses
/budget      — Budget limits
```

## Monitoring

- **Logs:** Pino logger (JSON in production, pretty in dev)
- **Database:** Supabase Dashboard
- **Costs:** `/cost` and `/budget` commands
- **Generation:** `generation_logs` table

## Troubleshooting

### Bot not responding

1. Check if bot process is running
2. Verify TELEGRAM_BOT_TOKEN
3. Check bot logs

### Generation fails

1. Verify OPENAI_API_KEY
2. Check budget limits (`/budget`)
3. Check Supabase connection

### Images not uploading

1. Verify Supabase Storage bucket exists
2. Check SUPABASE_SECRET_KEY permissions
3. Check bucket is public
