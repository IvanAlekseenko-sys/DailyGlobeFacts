# Roadmap

## Completed

### Infrastructure ✅
- [x] Project structure (Node.js + TypeScript)
- [x] GitHub repository
- [x] Supabase connection (new key system)
- [x] Database schema (posts, settings, generation_logs, publish_logs)
- [x] RLS configuration
- [x] Storage bucket creation
- [x] Environment configuration
- [x] Pino logger

### Content Generation ✅
- [x] OpenAI integration (GPT-5.4-mini)
- [x] System prompt for DailyGlobeFacts
- [x] User prompt with deduplication
- [x] Batch generation (1-20 posts)
- [x] Category rotation
- [x] Country deduplication
- [x] Token counting
- [x] Cost calculation
- [x] Budget check before generation

### Telegram Bot ✅
- [x] Bot setup with grammy
- [x] `/start` — Help
- [x] `/generate [count]` — Generate posts
- [x] `/list` — List posts by status
- [x] `/preview <id>` — Preview carousel
- [x] `/render <id>` — Build carousel
- [x] `/stats` — Statistics
- [x] `/categories` — Category balance
- [x] `/cost` — OpenAI expenses
- [x] `/budget` — Budget limits

### Carousel Rendering ✅
- [x] Canvas renderer (1080x1080)
- [x] Intro slide template
- [x] Fact slide template
- [x] CTA slide template
- [x] Category-based gradients
- [x] Slide counter
- [x] Branding
- [x] Supabase Storage upload

## In Progress

### Content Quality 🔄
- [x] English-only enforcement
- [x] Instagram-style headlines
- [x] Category rotation per batch
- [x] Country deduplication per batch
- [ ] Source verification workflow
- [ ] Manual content editing

## Next Steps

### Phase 1: Instagram Integration
1. Create Facebook Developer App
2. Connect Instagram Business Account
3. Implement Instagram Graph API
4. Add media container creation
5. Add carousel publishing
6. Implement token refresh

### Phase 2: Scheduling
1. Add node-cron
2. Implement generate-batch cron job
3. Implement publish-ready cron job
4. Add scheduled_at field logic
5. Add timezone support

### Phase 3: Queue System
1. Set up Redis
2. Implement BullMQ queues
3. Add worker processes
4. Add retry logic
5. Add job monitoring

### Phase 4: Admin Features
1. Add inline keyboards
2. Add /approve command
3. Add /reject command
4. Add /edit command
5. Add batch approval

## Future Ideas

### Content
- [ ] Multi-language support (Russian, Spanish, etc.)
- [ ] User-submitted facts
- [ ] Seasonal content
- [ ] Trending topics
- [ ] Country profiles

### Technical
- [ ] REST API for external access
- [ ] Web dashboard
- [ ] A/B testing for prompts
- [ ] Auto-scheduling based on engagement
- [ ] Image optimization
- [ ] Video carousels

### Growth
- [ ] Multiple Instagram accounts
- [ ] Cross-posting (Twitter, TikTok)
- [ ] Newsletter integration
- [ ] Mobile app for moderation

## Known Issues

1. Bot process dies when terminal closes (needs Railway/persistent hosting)
2. No approve/reject UI in Telegram (only render)
3. No Instagram integration yet
4. No automated scheduling yet

## Technical Decisions

1. **Supabase new keys** — Using Publishable/Secret keys instead of legacy anon/service_role
2. **Settings in DB** — Model and budget configurable without code changes
3. **Canvas over Puppeteer** — Faster, lighter, no browser dependency
4. **grammy over telegraf** — Modern, well-maintained, TypeScript-first
5. **Optional Redis** — MVP works without queues, Redis for production
