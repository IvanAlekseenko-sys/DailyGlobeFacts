CREATE TYPE post_status AS ENUM (
  'draft', 'approved', 'rejected', 'rendered', 'scheduled', 'published', 'failed'
);

CREATE TYPE fact_category AS ENUM (
  'geography', 'history', 'culture', 'economy', 'science', 'demography', 'records', 'other'
);

CREATE TYPE fact_check_status AS ENUM (
  'unchecked', 'pending', 'verified', 'disputed', 'unreliable'
);

CREATE TABLE posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  topic TEXT NOT NULL,
  country TEXT,
  category fact_category NOT NULL DEFAULT 'other',
  headline TEXT NOT NULL,
  description TEXT,
  body TEXT NOT NULL,
  hashtags TEXT[] DEFAULT '{}',

  slides JSONB NOT NULL DEFAULT '[]',
  image_urls TEXT[] DEFAULT '{}',

  source_name TEXT,
  source_url TEXT,
  fact_check_status fact_check_status NOT NULL DEFAULT 'unchecked',
  verification_notes TEXT,

  status post_status NOT NULL DEFAULT 'draft',
  rejection_reason TEXT,
  failure_reason TEXT,

  openai_model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  batch_id UUID NOT NULL,
  batch_index INTEGER NOT NULL,
  token_count INTEGER,
  generation_cost_usd NUMERIC(10,4),
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  approved_at TIMESTAMPTZ,
  rejected_at TIMESTAMPTZ,
  rendered_at TIMESTAMPTZ,

  scheduled_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  instagram_media_id TEXT,
  published_by TEXT DEFAULT 'cron',

  telegram_message_id INTEGER,
  telegram_chat_id BIGINT,

  is_deleted BOOLEAN NOT NULL DEFAULT false,
  deleted_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_posts_status ON posts(status) WHERE is_deleted = false;
CREATE INDEX idx_posts_scheduled ON posts(scheduled_at) WHERE status = 'rendered' AND is_deleted = false;
CREATE INDEX idx_posts_batch ON posts(batch_id);
CREATE INDEX idx_posts_created ON posts(created_at DESC);
CREATE INDEX idx_posts_model ON posts(openai_model, prompt_version);
CREATE INDEX idx_posts_country ON posts(country) WHERE is_deleted = false;
CREATE INDEX idx_posts_category ON posts(category) WHERE is_deleted = false;

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER posts_updated_at
  BEFORE UPDATE ON posts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TABLE publish_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID REFERENCES posts(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  details JSONB,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE generation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  finished_at TIMESTAMPTZ,
  model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  posts_generated INTEGER NOT NULL DEFAULT 0,
  success_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER,
  total_cost_usd NUMERIC(10,4),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_generation_logs_batch ON generation_logs(batch_id);
CREATE INDEX idx_generation_logs_model ON generation_logs(model, prompt_version);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO settings (key, value, description) VALUES
  ('posts_per_day', '1', 'Количество постов в день'),
  ('publish_time', '"12:00"', 'Время публикации'),
  ('batch_size', '20', 'Размер пакета генерации'),
  ('carousel_slides', '5', 'Количество слайдов в карусели'),
  ('timezone', '"Europe/Moscow"', 'Часовой пояс'),
  ('auto_generate_threshold', '10', 'Минимум постов в очереди для автогенерации'),
  ('openai_model', '"gpt-5.4-mini"', 'Модель OpenAI'),
  ('openai_prompt_version', '"v1"', 'Версия промпта'),
  ('minimize_repeats', 'true', 'Избегать повторов стран/тем'),
  ('require_sources', 'true', 'Требовать источники'),
  ('daily_budget_usd', '0.20', 'Дневной лимит расходов OpenAI'),
  ('monthly_budget_usd', '5.00', 'Месячный лимит расходов OpenAI'),
  ('budget_alert_threshold_percent', '80', 'Порог уведомления о бюджете (%)');

GRANT SELECT, INSERT, UPDATE, DELETE ON posts TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON publish_logs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON generation_logs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON settings TO service_role;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO service_role;
