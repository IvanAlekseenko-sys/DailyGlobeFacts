-- Publishing queue for scheduled posts
CREATE TABLE publish_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  scheduled_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'queued', -- queued, publishing, published, failed
  published_at TIMESTAMPTZ,
  instagram_media_id TEXT,
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  max_retries INTEGER DEFAULT 3,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_publish_queue_status ON publish_queue(status);
CREATE INDEX idx_publish_queue_scheduled ON publish_queue(scheduled_at) WHERE status = 'queued';
CREATE INDEX idx_publish_queue_position ON publish_queue(position) WHERE status = 'queued';

GRANT SELECT, INSERT, UPDATE, DELETE ON publish_queue TO service_role;
