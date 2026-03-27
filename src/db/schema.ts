import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * AGGREGATE-ONLY SCHEMA
 * NO individual posts stored - only k-anonymous aggregates (k≥5)
 */

/**
 * Social Topic Metrics (Daily Topic Aggregates)
 * K-Anonymity Enforced: Only topics with ≥5 mentions per day
 */
export const socialTopicMetrics = sqliteTable('social_topic_metrics', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),

  // Aggregation period
  date: text('date').notNull(), // Daily aggregation (YYYY-MM-DD)
  platform: text('platform').notNull(), // 'instagram' | 'tiktok' | 'reddit' | 'twitter' | 'facebook'

  // Topic (k-anonymous, min 5 posts)
  topicLabel: text('topic_label').notNull(), // e.g., "checkout_issues", "product_praise"
  postCount: integer('post_count').notNull(), // Must be >= 5 for k-anonymity

  // Aggregated sentiment (no individual posts)
  avgSentimentScore: real('avg_sentiment_score'), // Average of all posts (-1.0 to 1.0)
  sentimentDistribution: text('sentiment_distribution'), // JSON: {"positive": 12, "negative": 8, "neutral": 5}

  // Aggregated intent
  intentDistribution: text('intent_distribution'), // JSON: {"bug_report": 10, "question": 15}

  // Aggregated urgency
  avgUrgencyScore: real('avg_urgency_score'), // Average urgency (0.0-1.0)
  highUrgencyCount: integer('high_urgency_count'), // Count with urgency > 0.7

  // Product associations
  productMentionCounts: text('product_mention_counts'), // JSON: {"prod_1": 12, "prod_2": 8}

  // Engagement aggregates
  totalLikes: integer('total_likes').default(0),
  totalShares: integer('total_shares').default(0),
  totalComments: integer('total_comments').default(0),
  avgEngagementScore: real('avg_engagement_score'),

  // Sample text (PII-free, aggregated)
  sampleKeywords: text('sample_keywords'), // JSON: ["broken", "checkout", "mobile"] - NO full sentences

  // Timestamps
  createdAt: integer('created_at').notNull().default(Date.now()),
});

/**
 * Social Platform Metrics (Daily Platform Aggregates)
 */
export const socialPlatformMetrics = sqliteTable('social_platform_metrics', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),

  // Aggregation period
  date: text('date').notNull(),
  platform: text('platform').notNull(),

  // Overall counts
  totalMentions: integer('total_mentions').notNull(),
  totalPosts: integer('total_posts').notNull(),
  totalComments: integer('total_comments').notNull(),
  totalReplies: integer('total_replies').notNull(),

  // Sentiment aggregates
  avgSentimentScore: real('avg_sentiment_score'),
  positiveCount: integer('positive_count').default(0),
  negativeCount: integer('negative_count').default(0),
  neutralCount: integer('neutral_count').default(0),

  // Engagement aggregates
  totalLikes: integer('total_likes').default(0),
  totalShares: integer('total_shares').default(0),
  totalViews: integer('total_views').default(0),
  avgEngagementScore: real('avg_engagement_score'),

  // Language distribution
  languageDistribution: text('language_distribution'), // JSON: {"en": 45, "es": 12}

  // Timestamps
  createdAt: integer('created_at').notNull().default(Date.now()),
});

/**
 * Social Product Metrics (Daily Product Mention Aggregates)
 * K-Anonymity Enforced: Only products with ≥5 mentions per day
 */
export const socialProductMetrics = sqliteTable('social_product_metrics', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  productId: text('product_id').notNull(),

  // Aggregation period
  date: text('date').notNull(),
  platform: text('platform').notNull(),

  // Mention counts (k-anonymous)
  mentionCount: integer('mention_count').notNull(), // Must be >= 5

  // Sentiment aggregates
  avgSentimentScore: real('avg_sentiment_score'),
  sentimentDistribution: text('sentiment_distribution'), // JSON: {"positive": 12, "negative": 3}

  // Intent aggregates
  bugReportCount: integer('bug_report_count').default(0),
  praiseCount: integer('praise_count').default(0),
  questionCount: integer('question_count').default(0),
  refundRequestCount: integer('refund_request_count').default(0),

  // Urgency aggregates
  avgUrgencyScore: real('avg_urgency_score'),
  highUrgencyCount: integer('high_urgency_count'),

  // Timestamps
  createdAt: integer('created_at').notNull().default(Date.now()),
});

/**
 * Social Hourly Alerts (Real-Time Spike Detection)
 * K-Anonymity Enforced: Only trigger alerts for spikes with ≥5 posts
 */
export const socialHourlyAlerts = sqliteTable('social_hourly_alerts', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),

  // Time window
  hourTimestamp: integer('hour_timestamp').notNull(), // Start of hour (Unix timestamp)
  platform: text('platform').notNull(),

  // Alert type
  alertType: text('alert_type').notNull(), // 'negative_spike' | 'high_urgency_spike' | 'topic_spike'

  // Metrics (k-anonymous)
  affectedCount: integer('affected_count').notNull(), // Must be >= 5
  topicLabel: text('topic_label'), // For topic_spike
  productId: text('product_id'), // For product-specific alerts

  // Thresholds
  baselineAvg: real('baseline_avg'), // Normal hourly average
  currentValue: real('current_value'), // Current hourly value
  spikeMultiplier: real('spike_multiplier'), // How many times above baseline

  // Timestamps
  createdAt: integer('created_at').notNull().default(Date.now()),
});

// Type exports
export type SocialTopicMetric = typeof socialTopicMetrics.$inferSelect;
export type NewSocialTopicMetric = typeof socialTopicMetrics.$inferInsert;

export type SocialPlatformMetric = typeof socialPlatformMetrics.$inferSelect;
export type NewSocialPlatformMetric = typeof socialPlatformMetrics.$inferInsert;

export type SocialProductMetric = typeof socialProductMetrics.$inferSelect;
export type NewSocialProductMetric = typeof socialProductMetrics.$inferInsert;

export type SocialHourlyAlert = typeof socialHourlyAlerts.$inferSelect;
export type NewSocialHourlyAlert = typeof socialHourlyAlerts.$inferInsert;
