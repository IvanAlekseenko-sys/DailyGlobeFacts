-- Add caption fields to posts
ALTER TABLE posts ADD COLUMN caption TEXT;
ALTER TABLE posts ADD COLUMN caption_version INTEGER DEFAULT 1;

-- Versioned captions table for A/B testing
CREATE TABLE post_captions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  caption TEXT NOT NULL,
  hashtags TEXT[] DEFAULT '{}',
  hook_score INTEGER,
  openai_model TEXT,
  prompt_version TEXT,
  token_count INTEGER,
  generation_cost_usd NUMERIC(10,4),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE(post_id, version)
);

CREATE INDEX idx_post_captions_post ON post_captions(post_id);
CREATE INDEX idx_post_captions_active ON post_captions(post_id) WHERE is_active = true;

GRANT SELECT, INSERT, UPDATE, DELETE ON post_captions TO service_role;
