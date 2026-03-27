import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * INDIVIDUAL POST STORAGE SCHEMA
 * Stores individual posts with Gemini AI enrichments
 * Similar to web-ingest-service pattern
 */

/**
 * Social Posts (Individual Posts)
 * Stores each collected post with basic metadata
 */
export const socialPosts = sqliteTable('social_posts', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),

  // Platform identifiers
  platform: text('platform').notNull(), // 'instagram' | 'twitter' | 'reddit'
  platformPostId: text('platform_post_id').notNull(),

  // Author info
  authorId: text('author_id').notNull(),
  authorUsername: text('author_username'),

  // Content
  content: text('content').notNull(),
  publishedAt: text('published_at').notNull(),

  // Engagement metrics
  likes: integer('likes').default(0),
  shares: integer('shares').default(0),
  comments: integer('comments').default(0),
  views: integer('views').default(0),

  // Metadata
  language: text('language'),
  location: text('location'),
  mediaType: text('media_type'), // 'photo' | 'video' | 'text'

  // Processing status
  enrichmentStatus: text('enrichment_status').default('pending'), // 'pending' | 'processing' | 'completed' | 'failed'

  // Batch tracking
  batchId: text('batch_id').notNull(),
  capturedAt: text('captured_at').notNull(),

  // Timestamps
  createdAt: integer('created_at').notNull().default(Date.now()),
});

/**
 * Social Enrichments (Gemini AI Analysis)
 * Stores AI-generated insights for each post
 */
export const socialEnrichments = sqliteTable('social_enrichments', {
  id: text('id').primaryKey(),
  postId: text('post_id').notNull(), // FK to social_posts.id

  // Sentiment analysis
  sentimentScore: real('sentiment_score'), // -1.0 to 1.0
  sentimentLabel: text('sentiment_label'), // 'positive' | 'negative' | 'neutral'

  // Intent classification
  primaryIntent: text('primary_intent'), // 'bug_report' | 'question' | 'praise' | 'complaint' | 'feature_request'
  intentConfidence: real('intent_confidence'), // 0.0 to 1.0

  // Topic extraction
  topics: text('topics'), // JSON array: ["shipping", "customer_service"]
  primaryTopic: text('primary_topic'),

  // Urgency detection
  urgencyScore: real('urgency_score'), // 0.0 to 1.0
  isHighUrgency: integer('is_high_urgency').default(0), // boolean

  // Toxicity detection
  toxicityScore: real('toxicity_score'), // 0.0 to 1.0
  isToxic: integer('is_toxic').default(0), // boolean

  // Product mentions
  productMentions: text('product_mentions'), // JSON array: ["product_id_1", "product_id_2"]

  // AI metadata
  model: text('model'), // 'gemini-2.0-flash-exp'
  processingTimeMs: integer('processing_time_ms'),

  // Timestamps
  createdAt: integer('created_at').notNull().default(Date.now()),
});

/**
 * Social Embeddings (Vector Data)
 * Stores embedding vectors for semantic search
 */
export const socialEmbeddings = sqliteTable('social_embeddings', {
  id: text('id').primaryKey(),
  postId: text('post_id').notNull(), // FK to social_posts.id

  // Vector metadata
  vectorId: text('vector_id'), // ID in Vectorize
  embeddingModel: text('embedding_model'), // 'text-embedding-3-small' or similar

  // Timestamps
  createdAt: integer('created_at').notNull().default(Date.now()),
});

// Type exports
export type SocialPost = typeof socialPosts.$inferSelect;
export type NewSocialPost = typeof socialPosts.$inferInsert;

export type SocialEnrichment = typeof socialEnrichments.$inferSelect;
export type NewSocialEnrichment = typeof socialEnrichments.$inferInsert;

export type SocialEmbedding = typeof socialEmbeddings.$inferSelect;
export type NewSocialEmbedding = typeof socialEmbeddings.$inferInsert;
