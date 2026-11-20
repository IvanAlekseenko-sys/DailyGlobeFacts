# CURRENT_STATE.md

> Last updated: 2026-11-21

## Production: PAUSED (since 2026-11-21)

- **Railway:** service `DailyGlobeFacts` (`production`) — active deployment removed (`railway down`), auto-deploy on `main` disabled; env vars (18), domain (`https://dailyglobefacts-production.up.railway.app`), and GitHub link preserved
- **Supabase:** project `DailyGlobeFacts` (`hhuaasnifaywkollvxsb`, `eu-west-1`) — `INACTIVE` (paused)
- **Windows Scheduled Task:** `DailyGlobeFactsBot` — `Disabled`
- **Instagram:** `@daily.globe.facts` (Business, OAuth; will require reconnect via `📸 Instagram → 🔗 Connect` after >60 days pause)
- **Schedules (when running):** auto-publish every 5 minutes, token refresh daily 03:00, queue monitoring 12:00 + 18:00 (`Europe/Berlin`)

## Database (snapshot before pause)

| Table | Records / Notes |
|-------|-----------------|
| posts | 125 (non-deleted) |
| publish_queue | 0 queued |
| generation_logs | total OpenAI spend \$0.1068 (last generation: 2026-09-17) |
| publish_logs | last log: 2026-07-28 |
| post_captions | versioned captions |
| settings | key-value config + `instagram_auth` |

## Migrations: 001-007 all applied

## Source: 26 TypeScript files

| Module | Files | Purpose |
|--------|-------|---------|
| audit | 1 | Structured logging |
| carousel | 4 | Photo/template rendering |
| content | 3 | CRUD, captions, types |
| generator | 2 | Multi-story AI generation |
| instagram | 3 | Auth, publish, QA |
| publisher | 1 | Queue management |
| scheduler | 2 | Auto-publish + notifications |
| telegram | 1 | Bot commands + keyboards |

## Telegram Commands

/start /help /generate /list /queue /preview /render /stats /cost /budget /categories

## Recent Fixes

- Caption callback handler was missing (buttons did nothing)
- /help command was behind text handler (didn't work)
- New Images picks different photos via random offset
- Timezone corrected to Europe/Berlin
- Category rotation excludes most-used category
- Scheduler auto-renders before publishing
- Hashtag deduplication in published captions
- Queue shows all items (removed 5-item limit)
- Reschedule tracks queue entry state properly
