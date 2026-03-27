import { z } from '@hono/zod-openapi';

// ========================================
// Cloudflare Bindings
// ========================================

export type SupportedPlatform = 'instagram' | 'twitter' | 'reddit';

export interface Environment {
  // Cloudflare D1 — processor's own DB for aggregates
  DB: D1Database;

  // Cloudflare R2 — reads raw data written by collector
  RAW_DATA_BUCKET: R2Bucket;

  // Interaction service URL — POSTs aggregated results there
  INTERACTION_SERVICE_URL: string;
  INTERNAL_GATEWAY_KEY: string;

  ENVIRONMENT: string;
}

// ========================================
// Shared Types — MUST match collector exactly
// ========================================

export interface PlatformPost {
  platformPostId: string;
  authorId: string;
  authorUsername: string;
  content: string;
  publishedAt: string;
  engagement: {
    likes: number;
    shares: number;
    comments: number;
    views: number;
  };
  metadata: {
    language?: string;
    location?: string;
    mediaType?: string;
  };
}

export interface R2Envelope {
  meta: {
    orgId: string;
    platform: SupportedPlatform;
    capturedAt: string;
    batchId: string;
  };
  posts: PlatformPost[];
}

export interface ProcessorQueueMessage {
  orgId: string;
  platform: SupportedPlatform;
  r2Key: string;
  batchId: string;
  postCount: number;
  capturedAt: string;
}

// ========================================
// Aggregation Types — used by aggregator.ts
// ========================================

export interface TopicAggregate {
  postCount: number;
  sentimentScores: number[];
  urgencyScores: number[];
  intentCounts: Record<string, number>;
  engagementTotals: { likes: number; shares: number; comments: number };
  keywords: Set<string>;
  productMentions: Record<string, number>;
}

export interface AggregateMap {
  topics: Map<string, TopicAggregate>;
  platforms: Map<string, any>;
  products: Map<string, any>;
}

export interface ComputedAggregateStats {
  postCount: number;
  avgSentimentScore: number;
  sentimentDistribution: Record<string, number>;
  intentDistribution: Record<string, number>;
  avgUrgencyScore: number;
  highUrgencyCount: number;
  productMentionCounts: Record<string, number>;
  totalLikes: number;
  totalShares: number;
  totalComments: number;
  avgEngagementScore: number;
  sampleKeywords: string[];
}

// ========================================
// HTTP Process Request — for local dev direct POST
// ========================================

export interface DirectProcessRequest {
  orgId: string;
  platform: SupportedPlatform;
  batchId: string;
  posts: PlatformPost[];
}

// ========================================
// Zod Schemas for OpenAPI
// ========================================

export const HealthSchema = z
  .object({
    status: z.string(),
    service: z.string(),
    environment: z.string(),
  })
  .openapi('HealthResponse');

export const MetricsSchema = z
  .object({
    orgId: z.string(),
    metrics: z.array(z.any()),
  })
  .openapi('MetricsResponse');

export const ProcessResultSchema = z
  .object({
    batchId: z.string(),
    postsProcessed: z.number(),
    topicsFound: z.number(),
    topicsStored: z.number(),
    interactionsCreated: z.number(),
  })
  .openapi('ProcessResult');

export const ErrorSchema = z
  .object({
    error: z.string(),
  })
  .openapi('ErrorResponse');
