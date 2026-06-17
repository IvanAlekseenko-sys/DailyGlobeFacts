# Roadmap

## Completed

### Phase 1: Infrastructure ✅
- [x] Project structure (TypeScript, ESM)
- [x] GitHub repository
- [x] Supabase connection (new key system)
- [x] Database schema (posts, generation_logs, publish_logs, settings)
- [x] RLS configuration
- [x] Storage bucket creation
- [x] Railway deployment (24/7)
- [x] Windows Scheduled Task (local)

### Phase 2: Content Generation ✅
- [x] OpenAI integration (GPT-5.4-mini)
- [x] Story-based prompts (one fact per carousel)
- [x] Batch generation (1-20 posts)
- [x] Category rotation
- [x] Country deduplication
- [x] Token counting and cost calculation
- [x] Generation logs
- [x] Budget control

### Phase 3: Telegram Bot ✅
- [x] Bot initialization (grammy)
- [x] /start, /generate, /list commands
- [x] /preview, /render commands
- [x] /stats, /categories, /cost, /budget commands
- [x] Budget check before generation
- [x] Admin access control

### Phase 4: Carousel Rendering ✅
- [x] Canvas renderer (1080x1350)
- [x] Template background integration
- [x] Hook, Fact, CTA slide templates
- [x] Branding and slide counter
- [x] Supabase Storage upload
- [x] /preview and /render commands

## In Progress

### Phase 5: Content Quality 🔄
- [x] Story approach (one fact per carousel)
- [x] Instagram-style headlines
- [x] Template-based design
- [ ] Prompt tuning for better facts
- [ ] Source verification workflow

## Next Steps

### Phase 6: Instagram Integration
1. Create Facebook Developer App
2. Connect Instagram Business Account
3. Implement Instagram Graph API
4. Add media container creation
5. Add carousel publishing
6. Implement token refresh

### Phase 7: Scheduling
1. Add cron jobs (generate-batch, publish-ready)
2. Configurable publish times
3. Timezone support

### Phase 8: Queue System
1. Set up Redis
2. Implement BullMQ queues
3. Add retry logic

## Known Issues

1. Emoji flags not rendering (node-canvas limitation)
2. No approve/reject inline keyboards
3. No Instagram integration yet
4. No automated scheduling yet

## Technical Decisions

1. **Supabase new keys** — Publishable/Secret instead of legacy
2. **Settings in DB** — Model and budget configurable without deploy
3. **Canvas over Puppeteer** — Faster, lighter, no browser dependency
4. **Story approach** — One fact per carousel, not list of facts
5. **Template background** — Consistent visual style
6. **Railway** — 24/7 deployment, no local process management
