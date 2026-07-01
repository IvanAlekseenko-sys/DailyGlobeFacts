-- Music metadata (informational only, no provider integration)
ALTER TABLE posts ADD COLUMN music_mood TEXT;
ALTER TABLE posts ADD COLUMN music_genre TEXT;
ALTER TABLE posts ADD COLUMN music_keywords TEXT[];
ALTER TABLE posts ADD COLUMN music_energy INTEGER;
ALTER TABLE posts ADD COLUMN music_notes TEXT;
ALTER TABLE posts ADD COLUMN content_mood JSONB;
ALTER TABLE posts ADD COLUMN country_code TEXT;
ALTER TABLE posts ADD COLUMN country_flag TEXT;
