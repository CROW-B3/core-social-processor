-- CROW Social Media - Aggregate-Only Schema with K-Anonymity Enforcement
-- Migration: 0001_initial_aggregate_schema
-- Created: 2026-03-03
--
-- CRITICAL: This schema enforces aggregate-only storage with k-anonymity (k≥5)
-- NO individual posts are stored - only aggregated metrics

-- ========================================
-- Social Topic Metrics (Daily Aggregates)
-- ========================================
CREATE TABLE IF NOT EXISTS social_topic_metrics (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,

  -- Aggregation period
  date TEXT NOT NULL,
  platform TEXT NOT NULL,

  -- Topic (k-anonymous, min 5 posts)
  topic_label TEXT NOT NULL,
  post_count INTEGER NOT NULL CHECK(post_count >= 5),

  -- Aggregated sentiment
  avg_sentiment_score REAL,
  sentiment_distribution TEXT,

  -- Aggregated intent
  intent_distribution TEXT,

  -- Aggregated urgency
  avg_urgency_score REAL,
  high_urgency_count INTEGER,

  -- Product associations
  product_mention_counts TEXT,

  -- Engagement aggregates
  total_likes INTEGER DEFAULT 0,
  total_shares INTEGER DEFAULT 0,
  total_comments INTEGER DEFAULT 0,
  avg_engagement_score REAL,

  -- Sample keywords (NO full sentences)
  sample_keywords TEXT,

  -- Timestamps
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_topic_metrics_org ON social_topic_metrics(org_id);
CREATE INDEX IF NOT EXISTS idx_topic_metrics_date ON social_topic_metrics(date);
CREATE INDEX IF NOT EXISTS idx_topic_metrics_org_date ON social_topic_metrics(org_id, date);
CREATE INDEX IF NOT EXISTS idx_topic_metrics_topic ON social_topic_metrics(topic_label);
CREATE UNIQUE INDEX IF NOT EXISTS idx_topic_metrics_unique ON social_topic_metrics(org_id, date, platform, topic_label);

-- K-Anonymity Trigger: Prevent inserts with post_count < 5
CREATE TRIGGER IF NOT EXISTS enforce_k_anonymity_topic_metrics
BEFORE INSERT ON social_topic_metrics
FOR EACH ROW
WHEN NEW.post_count < 5
BEGIN
  SELECT RAISE(ABORT, 'K-anonymity violation: post_count must be >= 5');
END;

-- K-Anonymity Trigger: Prevent updates that reduce post_count below 5
CREATE TRIGGER IF NOT EXISTS enforce_k_anonymity_topic_metrics_update
BEFORE UPDATE ON social_topic_metrics
FOR EACH ROW
WHEN NEW.post_count < 5
BEGIN
  SELECT RAISE(ABORT, 'K-anonymity violation: post_count must be >= 5');
END;

-- ========================================
-- Social Platform Metrics (Daily Aggregates)
-- ========================================
CREATE TABLE IF NOT EXISTS social_platform_metrics (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,

  -- Aggregation period
  date TEXT NOT NULL,
  platform TEXT NOT NULL,

  -- Overall counts
  total_mentions INTEGER NOT NULL,
  total_posts INTEGER NOT NULL,
  total_comments INTEGER NOT NULL,
  total_replies INTEGER NOT NULL,

  -- Sentiment aggregates
  avg_sentiment_score REAL,
  positive_count INTEGER DEFAULT 0,
  negative_count INTEGER DEFAULT 0,
  neutral_count INTEGER DEFAULT 0,

  -- Engagement aggregates
  total_likes INTEGER DEFAULT 0,
  total_shares INTEGER DEFAULT 0,
  total_views INTEGER DEFAULT 0,
  avg_engagement_score REAL,

  -- Language distribution
  language_distribution TEXT,

  -- Timestamps
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_platform_metrics_org ON social_platform_metrics(org_id);
CREATE INDEX IF NOT EXISTS idx_platform_metrics_date ON social_platform_metrics(date);
CREATE INDEX IF NOT EXISTS idx_platform_metrics_org_date_platform ON social_platform_metrics(org_id, date, platform);
CREATE UNIQUE INDEX IF NOT EXISTS idx_platform_metrics_unique ON social_platform_metrics(org_id, date, platform);

-- ========================================
-- Social Product Metrics (Daily Aggregates)
-- ========================================
CREATE TABLE IF NOT EXISTS social_product_metrics (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  product_id TEXT NOT NULL,

  -- Aggregation period
  date TEXT NOT NULL,
  platform TEXT NOT NULL,

  -- Mention counts (k-anonymous)
  mention_count INTEGER NOT NULL CHECK(mention_count >= 5),

  -- Sentiment aggregates
  avg_sentiment_score REAL,
  sentiment_distribution TEXT,

  -- Intent aggregates
  bug_report_count INTEGER DEFAULT 0,
  praise_count INTEGER DEFAULT 0,
  question_count INTEGER DEFAULT 0,
  refund_request_count INTEGER DEFAULT 0,

  -- Urgency aggregates
  avg_urgency_score REAL,
  high_urgency_count INTEGER,

  -- Timestamps
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_product_metrics_org ON social_product_metrics(org_id);
CREATE INDEX IF NOT EXISTS idx_product_metrics_product ON social_product_metrics(product_id);
CREATE INDEX IF NOT EXISTS idx_product_metrics_date ON social_product_metrics(date);
CREATE INDEX IF NOT EXISTS idx_product_metrics_org_date ON social_product_metrics(org_id, date);
CREATE UNIQUE INDEX IF NOT EXISTS idx_product_metrics_unique ON social_product_metrics(org_id, product_id, date, platform);

-- K-Anonymity Trigger: Prevent inserts with mention_count < 5
CREATE TRIGGER IF NOT EXISTS enforce_k_anonymity_product_metrics
BEFORE INSERT ON social_product_metrics
FOR EACH ROW
WHEN NEW.mention_count < 5
BEGIN
  SELECT RAISE(ABORT, 'K-anonymity violation: mention_count must be >= 5');
END;

-- K-Anonymity Trigger: Prevent updates that reduce mention_count below 5
CREATE TRIGGER IF NOT EXISTS enforce_k_anonymity_product_metrics_update
BEFORE UPDATE ON social_product_metrics
FOR EACH ROW
WHEN NEW.mention_count < 5
BEGIN
  SELECT RAISE(ABORT, 'K-anonymity violation: mention_count must be >= 5');
END;

-- ========================================
-- Social Hourly Alerts (Spike Detection)
-- ========================================
CREATE TABLE IF NOT EXISTS social_hourly_alerts (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,

  -- Time window
  hour_timestamp INTEGER NOT NULL,
  platform TEXT NOT NULL,

  -- Alert type
  alert_type TEXT NOT NULL,

  -- Metrics (k-anonymous)
  affected_count INTEGER NOT NULL CHECK(affected_count >= 5),
  topic_label TEXT,
  product_id TEXT,

  -- Thresholds
  baseline_avg REAL,
  current_value REAL,
  spike_multiplier REAL,

  -- Timestamps
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_hourly_alerts_org ON social_hourly_alerts(org_id);
CREATE INDEX IF NOT EXISTS idx_hourly_alerts_timestamp ON social_hourly_alerts(hour_timestamp);
CREATE INDEX IF NOT EXISTS idx_hourly_alerts_type ON social_hourly_alerts(alert_type);

-- K-Anonymity Trigger: Prevent inserts with affected_count < 5
CREATE TRIGGER IF NOT EXISTS enforce_k_anonymity_hourly_alerts
BEFORE INSERT ON social_hourly_alerts
FOR EACH ROW
WHEN NEW.affected_count < 5
BEGIN
  SELECT RAISE(ABORT, 'K-anonymity violation: affected_count must be >= 5');
END;

-- K-Anonymity Trigger: Prevent updates that reduce affected_count below 5
CREATE TRIGGER IF NOT EXISTS enforce_k_anonymity_hourly_alerts_update
BEFORE UPDATE ON social_hourly_alerts
FOR EACH ROW
WHEN NEW.affected_count < 5
BEGIN
  SELECT RAISE(ABORT, 'K-anonymity violation: affected_count must be >= 5');
END;
