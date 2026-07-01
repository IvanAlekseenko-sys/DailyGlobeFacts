# Deployment Guide

## Railway Deployment

**URL:** https://dailyglobefacts-production.up.railway.app

### Auto-deploy
Push to `main` branch triggers automatic deployment.

### Manual deploy
```bash
railway up
```

### Environment Variables (Railway)
All variables set via `railway variables set KEY=VALUE` or Railway dashboard.

### Health Check
```
GET https://dailyglobefacts-production.up.railway.app/health
```
Returns component status (Supabase, Instagram, settings).

## Docker

```bash
docker build -f docker/Dockerfile -t dailyglobefacts .
docker run -p 3000:3000 --env-file .env dailyglobefacts
```

## Local Development

```bash
npm install
cp .env.example .env  # Configure all vars
npm run dev            # Starts bot + HTTP server
```

## Database Migrations

Run in Supabase SQL Editor in order:
1. `001_initial.sql` — Core schema
2. `002_rls_fix.sql` — RLS permissions
3. `003_budget_settings.sql` — Budget config
4. `004_diversity_settings.sql` — Content diversity
5. `005_captions.sql` — Caption versioning
6. `006_publish_queue.sql` — Publishing queue
7. `007_music_metadata.sql` — Music + country metadata

## Instagram Setup

1. Create Facebook Developer App at developers.facebook.com
2. Add Facebook Login product
3. Set Valid OAuth Redirect URIs to callback URL
4. Enable Client OAuth Login and Web OAuth Login
5. Set INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET on Railway
6. Connect via Telegram bot: 📸 Instagram → 🔗 Connect

## Post-Deploy Checklist

- [ ] `/health` returns 200 with all components OK
- [ ] `/start` shows main menu
- [ ] `📸 Instagram` shows connected status
- [ ] `/generate 1` produces a post
- [ ] `/preview <id>` renders slides
- [ ] 📤 Publish works end-to-end
