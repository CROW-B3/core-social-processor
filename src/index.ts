import type {
  ComputedAggregateStats,
  DirectProcessRequest,
  Environment,
  PlatformPost,
  ProcessorQueueMessage,
  R2Envelope,
  SupportedPlatform,
} from './types';
import { OpenAPIHono } from '@hono/zod-openapi';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import {
  socialPlatformMetrics,
  socialTopicMetrics,
} from './db/schema';
import {
  aggregatePosts,
  computeAggregateStats,
  enforceKAnonymity,
} from './lib/aggregator';
import { GetMetricsRoute, HealthRoute, ProcessRoute } from './routes';

const app = new OpenAPIHono<{ Bindings: Environment }>();

app.use(cors());
app.use(logger());

// ========================================
// Health Check
// ========================================

app.openapi(HealthRoute, c => {
  return c.json({
    status: 'ok',
    service: 'crow-social-processor',
    environment: c.env.ENVIRONMENT || 'unknown',
  });
});

// ========================================
// Get Metrics
// ========================================

app.openapi(GetMetricsRoute, async c => {
  const { orgId } = c.req.valid('param');
  const { platform, date } = c.req.valid('query');

  try {
    const db = drizzle(c.env.DB);

    const conditions = [eq(socialTopicMetrics.orgId, orgId)];
    if (platform) {
      conditions.push(eq(socialTopicMetrics.platform, platform));
    }
    if (date) {
      conditions.push(eq(socialTopicMetrics.date, date));
    }

    const metrics = await db
      .select()
      .from(socialTopicMetrics)
      .where(and(...conditions));

    return c.json({ orgId, metrics }, 200 as const);
  } catch (error) {
    console.error('Error fetching metrics:', error);
    return c.json({ error: String(error) }, 500 as const);
  }
});

// ========================================
// Direct HTTP Process (local dev — collector POSTs here)
// ========================================

app.openapi(ProcessRoute, async c => {
  const body = c.req.valid('json') as DirectProcessRequest;

  try {
    const result = await processBatch(
      c.env,
      body.orgId,
      body.platform,
      body.batchId,
      body.posts
    );
    return c.json(result, 200 as const);
  } catch (error) {
    console.error('Process error:', error);
    return c.json({ error: String(error) }, 500 as const);
  }
});

// ========================================
// OpenAPI docs
// ========================================

app.doc('/docs', {
  openapi: '3.0.0',
  info: {
    version: '1.0.0',
    title: 'CROW Social Processor API',
  },
});

// ========================================
// Core Processing Logic
// ========================================

async function processBatch(
  env: Environment,
  orgId: string,
  platform: SupportedPlatform,
  batchId: string,
  posts: PlatformPost[]
): Promise<{
  batchId: string;
  postsProcessed: number;
  topicsFound: number;
  topicsStored: number;
  interactionsCreated: number;
}> {
  console.warn(
    `Processing batch ${batchId}: ${posts.length} posts from ${platform} for org=${orgId}`
  );

  const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

  // 1. Aggregate posts in-memory
  const aggregates = aggregatePosts(posts, { orgId, platform, date });
  const topicsFound = aggregates.topics.size;
  console.warn(`Found ${topicsFound} topics before k-anonymity`);

  // 2. Enforce k-anonymity (k≥5)
  const filtered = enforceKAnonymity(aggregates, 5);
  const topicsStored = filtered.topics.size;

  // 3. Store aggregates in D1
  const db = drizzle(env.DB);
  let storedCount = 0;

  for (const [topicKey, aggregate] of filtered.topics.entries()) {
    const stats = computeAggregateStats(aggregate);
    const parts = topicKey.split(':');
    const topicLabel = parts[3] || 'unknown';

    try {
      await db.insert(socialTopicMetrics).values({
        id: crypto.randomUUID(),
        orgId,
        date,
        platform,
        topicLabel,
        postCount: stats.postCount,
        avgSentimentScore: stats.avgSentimentScore,
        sentimentDistribution: JSON.stringify(stats.sentimentDistribution),
        intentDistribution: JSON.stringify(stats.intentDistribution),
        avgUrgencyScore: stats.avgUrgencyScore,
        highUrgencyCount: stats.highUrgencyCount,
        productMentionCounts: JSON.stringify(stats.productMentionCounts),
        totalLikes: stats.totalLikes,
        totalShares: stats.totalShares,
        totalComments: stats.totalComments,
        avgEngagementScore: stats.avgEngagementScore,
        sampleKeywords: JSON.stringify(stats.sampleKeywords),
        createdAt: Date.now(),
      });
      storedCount++;
    } catch (error) {
      // May fail due to unique constraint or k-anonymity trigger — log and continue
      console.warn(`Failed to store topic metric ${topicKey}:`, error);
    }
  }

  // 4. Store platform-level aggregate
  try {
    const totalPosts = posts.length;
    const totalLikes = posts.reduce((s, p) => s + p.engagement.likes, 0);
    const totalShares = posts.reduce((s, p) => s + p.engagement.shares, 0);
    const totalComments = posts.reduce((s, p) => s + p.engagement.comments, 0);
    const totalViews = posts.reduce((s, p) => s + p.engagement.views, 0);

    // Simple sentiment distribution from all posts
    let positive = 0; let negative = 0; let neutral = 0;
    for (const [, agg] of filtered.topics.entries()) {
      const dist = computeAggregateStats(agg).sentimentDistribution;
      positive += dist.positive || 0;
      negative += dist.negative || 0;
      neutral += dist.neutral || 0;
    }

    await db.insert(socialPlatformMetrics).values({
      id: crypto.randomUUID(),
      orgId,
      date,
      platform,
      totalMentions: totalPosts,
      totalPosts,
      totalComments,
      totalReplies: 0,
      avgSentimentScore: positive > negative ? 0.3 : negative > positive ? -0.3 : 0,
      positiveCount: positive,
      negativeCount: negative,
      neutralCount: neutral,
      totalLikes,
      totalShares,
      totalViews,
      avgEngagementScore: totalPosts > 0 ? (totalLikes + totalShares + totalComments) / totalPosts : 0,
      languageDistribution: JSON.stringify({ en: totalPosts }),
      createdAt: Date.now(),
    });
  } catch (error) {
    console.warn('Failed to store platform metric:', error);
  }

  // 5. POST topic aggregates to interaction service
  let interactionsCreated = 0;

  for (const [topicKey, aggregate] of filtered.topics.entries()) {
    const stats = computeAggregateStats(aggregate);
    const parts = topicKey.split(':');
    const topicLabel = parts[3] || 'unknown';

    try {
      const success = await postToInteractionService(env, orgId, {
        topicLabel,
        platform,
        date,
        stats,
      });
      if (success) interactionsCreated++;
    } catch (error) {
      console.warn(`Failed to create interaction for topic ${topicLabel}:`, error);
    }
  }

  console.warn(
    `Batch ${batchId} complete: ${posts.length} posts, ${topicsFound} topics found, ${topicsStored} stored, ${interactionsCreated} interactions created`
  );

  return {
    batchId,
    postsProcessed: posts.length,
    topicsFound,
    topicsStored: storedCount,
    interactionsCreated,
  };
}

// ========================================
// Interaction Service Client
// ========================================

async function postToInteractionService(
  env: Environment,
  orgId: string,
  data: {
    topicLabel: string;
    platform: string;
    date: string;
    stats: ComputedAggregateStats;
  }
): Promise<boolean> {
  if (!env.INTERACTION_SERVICE_URL) {
    console.warn('INTERACTION_SERVICE_URL not set, skipping');
    return false;
  }

  const { topicLabel, platform, date, stats } = data;

  const body = {
    organizationId: orgId,
    sourceType: 'social',
    data: JSON.stringify({
      topic: topicLabel,
      postCount: stats.postCount,
      sentiment: {
        avg: stats.avgSentimentScore,
        distribution: stats.sentimentDistribution,
      },
      urgency: {
        avg: stats.avgUrgencyScore,
        highCount: stats.highUrgencyCount,
      },
      keywords: stats.sampleKeywords,
      platform,
      date,
      intents: stats.intentDistribution,
      engagement: {
        likes: stats.totalLikes,
        shares: stats.totalShares,
        comments: stats.totalComments,
        avgScore: stats.avgEngagementScore,
      },
    }),
    summary: `Topic: ${topicLabel} - ${stats.postCount} posts, avg sentiment: ${stats.avgSentimentScore.toFixed(2)}, platform: ${platform}`,
    timestamp: Date.now(),
  };

  try {
    const url = `${env.INTERACTION_SERVICE_URL}/api/v1/interactions/create-interaction`;
    console.warn(`POSTing interaction to ${url} for topic=${topicLabel}`);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Key': env.INTERNAL_GATEWAY_KEY || '',
        'X-Organization-Id': orgId,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error(`Interaction service error ${response.status}: ${text}`);
      return false;
    }

    const result = await response.json();
    console.warn(`Interaction created for topic=${topicLabel}:`, result);
    return true;
  } catch (error) {
    console.error(`Interaction service POST failed:`, error);
    return false;
  }
}

// ========================================
// Queue Consumer (for cloud deployment)
// ========================================

async function handleQueueBatch(
  batch: MessageBatch<ProcessorQueueMessage>,
  env: Environment
): Promise<void> {
  console.warn(`Queue batch received: ${batch.messages.length} messages`);

  for (const message of batch.messages) {
    const msg = message.body;
    console.warn(
      `Processing queue message: batch=${msg.batchId} platform=${msg.platform} r2Key=${msg.r2Key}`
    );

    try {
      // Read R2 envelope
      const r2Object = await env.RAW_DATA_BUCKET.get(msg.r2Key);
      if (!r2Object) {
        console.error(`R2 object not found: ${msg.r2Key}`);
        message.ack();
        continue;
      }

      const text = await r2Object.text();
      const envelope = JSON.parse(text) as R2Envelope;

      // Process the batch
      await processBatch(
        env,
        envelope.meta.orgId,
        envelope.meta.platform,
        envelope.meta.batchId,
        envelope.posts
      );

      // Delete R2 after processing (privacy: don't keep raw data)
      try {
        await env.RAW_DATA_BUCKET.delete(msg.r2Key);
        console.warn(`Deleted R2 object: ${msg.r2Key}`);
      } catch (deleteError) {
        console.warn(`Failed to delete R2 object ${msg.r2Key}:`, deleteError);
      }

      message.ack();
    } catch (error) {
      console.error(`Failed to process queue message ${msg.batchId}:`, error);
      message.retry();
    }
  }
}

// ========================================
// Export: HTTP handler + Queue consumer
// ========================================

export default {
  fetch: app.fetch,
  queue: handleQueueBatch,
};
