import type { AggregateMap, PlatformPost, TopicAggregate } from '../types';

/**
 * AGGREGATE-ONLY PROCESSOR
 * Processes posts in-memory, aggregates them, then deletes raw data
 * NEVER stores individual posts - only k-anonymous (k≥5) aggregates
 */

/**
 * Aggregate posts in-memory
 * Groups by: org_id, platform, date, topic
 */
export function aggregatePosts(posts: PlatformPost[], metadata: {
  orgId: string;
  platform: string;
  date: string;
}): AggregateMap {
  const aggregates: AggregateMap = {
    topics: new Map(),
    platforms: new Map(),
    products: new Map(),
  };

  for (const post of posts) {
    // Extract topic from content (simplified - real implementation would use Gemini)
    const topic = extractTopic(post.content);

    // Create aggregate key
    const topicKey = `${metadata.orgId}:${metadata.platform}:${metadata.date}:${topic}`;

    // Get or create aggregate
    let aggregate = aggregates.topics.get(topicKey);
    if (!aggregate) {
      aggregate = {
        postCount: 0,
        sentimentScores: [],
        urgencyScores: [],
        intentCounts: {},
        engagementTotals: { likes: 0, shares: 0, comments: 0 },
        keywords: new Set(),
        productMentions: {},
      };
      aggregates.topics.set(topicKey, aggregate);
    }

    // Aggregate metrics
    aggregate.postCount++;

    // Sentiment (simplified - real implementation would use Gemini)
    const sentimentScore = calculateSentiment(post.content);
    aggregate.sentimentScores.push(sentimentScore);

    // Urgency (simplified - real implementation would use Gemini)
    const urgencyScore = calculateUrgency(post.content);
    aggregate.urgencyScores.push(urgencyScore);

    // Intent (simplified - real implementation would use Gemini)
    const intent = classifyIntent(post.content);
    aggregate.intentCounts[intent] = (aggregate.intentCounts[intent] || 0) + 1;

    // Engagement
    aggregate.engagementTotals.likes += post.engagement.likes;
    aggregate.engagementTotals.shares += post.engagement.shares;
    aggregate.engagementTotals.comments += post.engagement.comments;

    // Extract keywords (NOT full sentences)
    const keywords = extractKeywords(post.content);
    keywords.forEach(k => aggregate!.keywords.add(k));

    // Product mentions (simplified - real implementation would use semantic matching)
    const products = extractProductMentions(post.content);
    products.forEach(productId => {
      aggregate!.productMentions[productId] = (aggregate!.productMentions[productId] || 0) + 1;
    });
  }

  return aggregates;
}

/**
 * Filter aggregates by k-anonymity threshold
 * Only keep aggregates with post_count >= k
 */
export function enforceKAnonymity(aggregates: AggregateMap, k: number = 5): AggregateMap {
  const filtered: AggregateMap = {
    topics: new Map(),
    platforms: new Map(),
    products: new Map(),
  };

  // Filter topic aggregates
  for (const [key, aggregate] of aggregates.topics.entries()) {
    if (aggregate.postCount >= k) {
      filtered.topics.set(key, aggregate);
    } else {
      console.warn(`⚠️ Suppressed topic aggregate (count=${aggregate.postCount}, k=${k}): ${key}`);
    }
  }

  console.warn(`✅ K-anonymity enforced: ${filtered.topics.size}/${aggregates.topics.size} topics kept (k≥${k})`);

  return filtered;
}

/**
 * Compute aggregate statistics
 */
export function computeAggregateStats(aggregate: TopicAggregate) {
  return {
    postCount: aggregate.postCount,
    avgSentimentScore: average(aggregate.sentimentScores),
    sentimentDistribution: distributionFromScores(aggregate.sentimentScores),
    intentDistribution: aggregate.intentCounts,
    avgUrgencyScore: average(aggregate.urgencyScores),
    highUrgencyCount: aggregate.urgencyScores.filter(s => s > 0.7).length,
    productMentionCounts: aggregate.productMentions,
    totalLikes: aggregate.engagementTotals.likes,
    totalShares: aggregate.engagementTotals.shares,
    totalComments: aggregate.engagementTotals.comments,
    avgEngagementScore: average([
      aggregate.engagementTotals.likes,
      aggregate.engagementTotals.shares,
      aggregate.engagementTotals.comments,
    ]),
    sampleKeywords: Array.from(aggregate.keywords).slice(0, 20), // Top 20 keywords
  };
}

// ========================================
// Helper Functions (Simplified Stubs)
// ========================================

/**
 * Extract topic from content
 * NOTE: In production, integrate Gemini AI for topic extraction:
 * - Endpoint: Gemini 2.0 Flash with custom topic classification prompt
 * - Fallback: Basic keyword matching (current implementation)
 */
function extractTopic(content: string): string {
  const keywords = content.toLowerCase();

  // Product-related topics
  if (keywords.includes('checkout') || keywords.includes('payment') || keywords.includes('cart'))
    return 'checkout_issues';
  if (keywords.includes('shipping') || keywords.includes('delivery'))
    return 'shipping_delivery';
  if (keywords.includes('refund') || keywords.includes('return'))
    return 'refunds_returns';

  // Quality topics
  if (keywords.includes('bug') || keywords.includes('broken') || keywords.includes('error'))
    return 'bug_reports';
  if (keywords.includes('quality') || keywords.includes('defect'))
    return 'quality_issues';

  // Positive topics
  if (keywords.includes('love') || keywords.includes('great') || keywords.includes('amazing'))
    return 'product_praise';
  if (keywords.includes('recommend') || keywords.includes('favorite'))
    return 'recommendations';

  // Support topics
  if (keywords.includes('help') || keywords.includes('how') || keywords.includes('?'))
    return 'support_questions';

  return 'general_feedback';
}

/**
 * Calculate sentiment score
 * NOTE: In production, integrate Gemini AI for sentiment analysis:
 * - Model: Gemini 2.0 Flash with sentiment prompt
 * - Returns: -1.0 (very negative) to 1.0 (very positive)
 * - Fallback: Keyword-based heuristic (current implementation)
 */
function calculateSentiment(content: string): number {
  const keywords = content.toLowerCase();
  let score = 0.0;

  // Strong negative indicators
  if (keywords.match(/hate|terrible|awful|worst|horrible|disgusting/)) score -= 0.8;
  else if (keywords.match(/bad|poor|disappointed|unhappy|frustrated/)) score -= 0.5;
  else if (keywords.match(/not good|mediocre|meh/)) score -= 0.3;

  // Strong positive indicators
  if (keywords.match(/love|amazing|excellent|perfect|best|fantastic/)) score += 0.8;
  else if (keywords.match(/great|good|nice|happy|pleased|satisfied/)) score += 0.5;
  else if (keywords.match(/okay|fine|decent/)) score += 0.2;

  // Clamp to [-1.0, 1.0]
  return Math.max(-1.0, Math.min(1.0, score));
}

/**
 * Calculate urgency score
 * NOTE: In production, integrate Gemini AI for urgency detection:
 * - Factors: Time sensitivity, escalation words, emotional intensity
 * - Returns: 0.0 (low urgency) to 1.0 (critical)
 */
function calculateUrgency(content: string): number {
  const keywords = content.toLowerCase();

  // Critical urgency indicators
  if (keywords.match(/urgent|emergency|asap|immediately|now|critical/)) return 0.9;
  if (keywords.match(/soon|quickly|fast|priority|important/)) return 0.7;
  if (keywords.match(/please|waiting|need|help/)) return 0.5;

  // Default medium-low urgency
  return 0.3;
}

/**
 * Classify user intent
 * NOTE: In production, integrate Gemini AI for intent classification:
 * - Categories: bug_report, feature_request, praise, complaint, question, refund_request
 * - Confidence scoring for multi-intent posts
 */
function classifyIntent(content: string): string {
  const keywords = content.toLowerCase();

  // Bug reports
  if (keywords.match(/bug|error|crash|broken|not working|issue|problem/))
    return 'bug_report';

  // Feature requests
  if (keywords.match(/feature|add|wish|would be|should have|could you/))
    return 'feature_request';

  // Praise
  if (keywords.match(/love|thank|great|amazing|excellent|appreciate/))
    return 'praise';

  // Complaints
  if (keywords.match(/disappointed|unhappy|frustrated|annoyed|terrible/))
    return 'complaint';

  // Questions
  if (keywords.match(/\?|how|what|when|where|why|can i|is it/))
    return 'question';

  // Refund/cancellation requests
  if (keywords.match(/refund|cancel|money back|return|unsubscribe/))
    return 'refund_request';

  return 'general_feedback';
}

/**
 * Extract keywords from content
 * NOTE: In production, use proper NLP for keyword extraction:
 * - TF-IDF scoring for importance
 * - Named entity recognition (products, brands)
 * - Current: Simple stop-word filtering
 */
function extractKeywords(content: string): string[] {
  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'is', 'was', 'are', 'were', 'been', 'be', 'have', 'has',
    'had', 'do', 'does', 'did', 'will', 'would', 'should', 'could', 'may',
    'might', 'can', 'this', 'that', 'these', 'those', 'i', 'you', 'he',
    'she', 'it', 'we', 'they', 'my', 'your', 'his', 'her', 'its', 'our',
    'their', 'me', 'him', 'them', 'am', 'so', 'just', 'very', 'too'
  ]);

  return content
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 3 && !stopWords.has(word))
    .slice(0, 15);  // Top 15 keywords
}

/**
 * Extract product mentions from content
 * NOTE: In production, implement semantic matching:
 * - Load org's product catalog from D1
 * - Use Gemini embeddings for semantic similarity
 * - Match product names, SKUs, common aliases
 * - Current: Returns empty (requires product catalog integration)
 */
function extractProductMentions(_content: string): string[] {
  // Placeholder for product matching
  // In production: Query D1 for products, match against content
  // Example: const products = await db.select().from(products).where(eq(products.orgId, orgId));
  //          return products.filter(p => content.includes(p.name)).map(p => p.id);
  return [];
}

function average(numbers: number[]): number {
  if (numbers.length === 0) return 0;
  return numbers.reduce((a, b) => a + b, 0) / numbers.length;
}

function distributionFromScores(scores: number[]): Record<string, number> {
  const distribution = { positive: 0, negative: 0, neutral: 0 };
  for (const score of scores) {
    if (score > 0.3) distribution.positive++;
    else if (score < -0.3) distribution.negative++;
    else distribution.neutral++;
  }
  return distribution;
}
