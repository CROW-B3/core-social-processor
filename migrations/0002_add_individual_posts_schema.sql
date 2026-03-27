-- Migration: Add individual posts storage schema
-- Stores individual posts with Gemini AI enrichments (NOT k-anonymous aggregates)

-- Social Posts table (individual posts)
CREATE TABLE IF NOT EXISTS social_posts (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,

  -- Platform identifiers
  platform TEXT NOT NULL,
  platform_post_id TEXT NOT NULL,

  -- Author info
  author_id TEXT NOT NULL,
  author_username TEXT,

  -- Content
  content TEXT NOT NULL,
  published_at TEXT NOT NULL,

  -- Engagement metrics
  likes INTEGER DEFAULT 0,
  shares INTEGER DEFAULT 0,
  comments INTEGER DEFAULT 0,
  views INTEGER DEFAULT 0,

  -- Metadata
  language TEXT,
  location TEXT,
  media_type TEXT,

  -- Processing status
  enrichment_status TEXT DEFAULT 'pending',

  -- Batch tracking
  batch_id TEXT NOT NULL,
  captured_at TEXT NOT NULL,

  -- Timestamps
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Social Enrichments table (Gemini AI analysis)
CREATE TABLE IF NOT EXISTS social_enrichments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,

  -- Sentiment analysis
  sentiment_score REAL,
  sentiment_label TEXT,

  -- Intent classification
  primary_intent TEXT,
  intent_confidence REAL,

  -- Topic extraction
  topics TEXT,
  primary_topic TEXT,

  -- Urgency detection
  urgency_score REAL,
  is_high_urgency INTEGER DEFAULT 0,

  -- Toxicity detection
  toxicity_score REAL,
  is_toxic INTEGER DEFAULT 0,

  -- Product mentions
  product_mentions TEXT,

  -- AI metadata
  model TEXT,
  processing_time_ms INTEGER,

  -- Timestamps
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),

  FOREIGN KEY (post_id) REFERENCES social_posts(id)
);

-- Social Embeddings table (vector data)
CREATE TABLE IF NOT EXISTS social_embeddings (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,

  -- Vector metadata
  vector_id TEXT,
  embedding_model TEXT,

  -- Timestamps
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),

  FOREIGN KEY (post_id) REFERENCES social_posts(id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_social_posts_org ON social_posts(org_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_platform ON social_posts(platform);
CREATE INDEX IF NOT EXISTS idx_social_posts_batch ON social_posts(batch_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_status ON social_posts(enrichment_status);
CREATE INDEX IF NOT EXISTS idx_social_posts_published ON social_posts(published_at);

CREATE INDEX IF NOT EXISTS idx_social_enrichments_post ON social_enrichments(post_id);
CREATE INDEX IF NOT EXISTS idx_social_enrichments_intent ON social_enrichments(primary_intent);
CREATE INDEX IF NOT EXISTS idx_social_enrichments_urgency ON social_enrichments(is_high_urgency);

CREATE INDEX IF NOT EXISTS idx_social_embeddings_post ON social_embeddings(post_id);
