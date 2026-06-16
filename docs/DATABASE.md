# Database Schema

## Tables

### `posts`

Main table for all generated content.

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `topic` | TEXT | Short topic description |
| `country` | TEXT | Country name (English) |
| `category` | fact_category | Category enum |
| `headline` | TEXT | Instagram headline |
| `description` | TEXT | Caption for Instagram |
| `body` | TEXT | Full post text |
| `hashtags` | TEXT[] | Hashtags array |
| `slides` | JSONB | Slide content array |
| `image_urls` | TEXT[] | Supabase Storage URLs |
| `source_name` | TEXT | Source name |
| `source_url` | TEXT | Source URL |
| `fact_check_status` | fact_check_status | Verification status |
| `verification_notes` | TEXT | Verification notes |
| `status` | post_status | Current status |
| `rejection_reason` | TEXT | Reason if rejected |
| `failure_reason` | TEXT | Reason if failed |
| `openai_model` | TEXT | Model used |
| `prompt_version` | TEXT | Prompt version |
| `batch_id` | UUID | Batch identifier |
| `batch_index` | INTEGER | Index in batch |
| `token_count` | INTEGER | Tokens used |
| `generation_cost_usd` | NUMERIC | Cost in USD |
| `generated_at` | TIMESTAMPTZ | Generation time |
| `approved_at` | TIMESTAMPTZ | Approval time |
| `rejected_at` | TIMESTAMPTZ | Rejection time |
| `rendered_at` | TIMESTAMPTZ | Render time |
| `scheduled_at` | TIMESTAMPTZ | Scheduled time |
| `published_at` | TIMESTAMPTZ | Publication time |
| `instagram_media_id` | TEXT | Instagram media ID |
| `published_by` | TEXT | 'cron' or 'manual' |
| `telegram_message_id` | INTEGER | Telegram message ID |
| `telegram_chat_id` | BIGINT | Telegram chat ID |
| `is_deleted` | BOOLEAN | Soft delete flag |
| `deleted_at` | TIMESTAMPTZ | Soft delete time |
| `created_at` | TIMESTAMPTZ | Creation time |
| `updated_at` | TIMESTAMPTZ | Last update time |

**Indexes:**
- `idx_posts_status` — Filter by status (excludes deleted)
- `idx_posts_scheduled` — Scheduled posts for publishing
- `idx_posts_batch` — Batch grouping
- `idx_posts_created` — Chronological ordering
- `idx_posts_model` — Model/prompt analysis
- `idx_posts_country` — Country deduplication
- `idx_posts_category` — Category balance

### `generation_logs`

Tracks batch generation statistics.

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `batch_id` | UUID | Batch identifier |
| `started_at` | TIMESTAMPTZ | Start time |
| `finished_at` | TIMESTAMPTZ | End time |
| `model` | TEXT | OpenAI model used |
| `prompt_version` | TEXT | Prompt version |
| `posts_generated` | INTEGER | Total requested |
| `success_count` | INTEGER | Successful |
| `failed_count` | INTEGER | Failed |
| `total_tokens` | INTEGER | Total tokens |
| `total_cost_usd` | NUMERIC | Total cost |
| `error_message` | TEXT | Error if failed |
| `created_at` | TIMESTAMPTZ | Log time |

### `publish_logs`

Tracks publication attempts.

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `post_id` | UUID | Post reference |
| `action` | TEXT | Action type |
| `details` | JSONB | Additional data |
| `error_message` | TEXT | Error message |
| `created_at` | TIMESTAMPTZ | Log time |

### `settings`

Key-value configuration store.

| Column | Type | Description |
|--------|------|-------------|
| `key` | TEXT | Setting key (PK) |
| `value` | JSONB | Setting value |
| `description` | TEXT | Human-readable description |
| `updated_at` | TIMESTAMPTZ | Last update |

**Default settings:**

| Key | Default | Description |
|-----|---------|-------------|
| `posts_per_day` | 1 | Posts per day |
| `publish_time` | "12:00" | Publication time |
| `batch_size` | 20 | Generation batch size |
| `carousel_slides` | 5 | Slides per carousel |
| `timezone` | "Europe/Moscow" | Timezone |
| `auto_generate_threshold` | 10 | Min posts for auto-gen |
| `openai_model` | "gpt-5.4-mini" | OpenAI model |
| `openai_prompt_version` | "v1" | Prompt version |
| `minimize_repeats` | true | Avoid repeats |
| `require_sources` | true | Require sources |
| `daily_budget_usd` | 0.20 | Daily limit |
| `monthly_budget_usd` | 5.00 | Monthly limit |
| `budget_alert_threshold_percent` | 80 | Alert threshold |
| `unique_country_per_batch` | true | Unique country |
| `unique_category_per_batch` | true | Unique category |
| `avoid_recent_countries` | 10 | Recent countries to skip |
| `avoid_recent_topics` | 20 | Recent topics to skip |
| `content_language` | "en" | Content language |

## Enums

```sql
CREATE TYPE post_status AS ENUM (
  'draft', 'approved', 'rejected', 'rendered', 'scheduled', 'published', 'failed'
);

CREATE TYPE fact_category AS ENUM (
  'geography', 'history', 'culture', 'economy', 'science', 'demography', 'records', 'other'
);

CREATE TYPE fact_check_status AS ENUM (
  'unchecked', 'pending', 'verified', 'disputed', 'unreliable'
);
```

## Example Records

### Post

```json
{
  "id": "a8fe18b0-92d7-4463-a434-63bc269a6c2d",
  "topic": "World's northernmost town",
  "country": "Norway",
  "category": "demography",
  "headline": "The world's northernmost town has fewer than 1,000 residents",
  "description": "Longyearbyen on Svalbard is the northernmost town",
  "body": "Longyearbyen, on the Svalbard archipelago...",
  "hashtags": ["norway", "arctic", "geography"],
  "slides": [
    {"type": "intro", "text": "The Northernmost Town on Earth"},
    {"type": "fact", "text": "Longyearbyen has fewer than 1,000 residents", "emphasis": "1,000 residents"},
    {"type": "cta", "text": "Follow @DailyGlobeFacts for more!"}
  ],
  "image_urls": [],
  "status": "draft",
  "openai_model": "gpt-5.4-mini",
  "prompt_version": "v1",
  "batch_id": "abb936c5-ef31-471c-97d0-f0bb7606634e",
  "batch_index": 0,
  "token_count": 976,
  "generation_cost_usd": 0.0004,
  "is_deleted": false
}
```

### Generation Log

```json
{
  "id": "290fab5a-7eec-4400-8ce1-68dfd12e7331",
  "batch_id": "abb936c5-ef31-471c-97d0-f0bb7606634e",
  "started_at": "2026-06-15T23:16:37.93+00:00",
  "finished_at": "2026-06-15T23:16:41.346+00:00",
  "model": "gpt-5.4-mini",
  "prompt_version": "v1",
  "posts_generated": 1,
  "success_count": 1,
  "failed_count": 0,
  "total_tokens": 976,
  "total_cost_usd": 0.0004
}
```
