# Roadmap

## v1.0 — Reference Implementation (CURRENT)

Status: ⏸️ Paused (2026-11-21; production deployment and database paused to save hosting costs)

### Completed
- Multi-story carousel generation with weighted scoring
- Photo-based rendering with Pexels API
- Instagram OAuth connection
- Instagram carousel publishing
- Telegram bot with inline keyboards
- Publishing queue with scheduling
- Auto-publish scheduler (5min cycle)
- Token auto-refresh (daily)
- QA validation before publish
- Retry logic with exponential backoff
- Audit logging
- Health check endpoint
- Caption versioning (A/B testing)
- Music metadata (informational)
- Country flags in captions

### Infrastructure
- Railway deployment with auto-deploy
- Supabase database (7 migrations)
- Express HTTP server (OAuth + health)
- Graceful shutdown
- Structured logging (pino)

---

## v1.1 — Bug Fixes & Improvements

Status: Planned

- Improve Pexels photo relevance (better search queries, exclude patterns)
- Add App Review for Instagram Graph API (unlimited publishing)
- Caption quality scoring
- Photo diversity scoring
- Engagement analytics

## v1.2 — Content Intelligence

Status: Planned

- Topic popularity tracking
- Best posting time analysis
- Engagement rate monitoring
- Content performance dashboard

## v2.0 — Multi-Account

Status: Future

- Multiple Instagram accounts
- Multiple Telegram admin roles
- Account-specific queues and scheduling
- Cross-account analytics

## v2.1 — AI Content Optimization

Status: Future

- A/B test caption variants
- Engagement-based headline learning
- Automated content quality scoring
- Topic recommendation engine
