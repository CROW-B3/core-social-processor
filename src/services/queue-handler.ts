import type { Environment, RawSocialMessage, CollectedItem, EnrichedInteractionMessage } from '../types';
import { enrichSocialContent } from './enrichment';

export async function processSocialBatch(
  message: RawSocialMessage,
  env: Environment
): Promise<void> {
  let items: CollectedItem[] = [];

  try {
    const parsed = JSON.parse(message.data) as { items?: CollectedItem[] };
    items = parsed.items || [];
  } catch {
    console.error('[queue-handler] Failed to parse message data');
    return;
  }

  if (items.length === 0) {
    console.warn('[queue-handler] No items in message, skipping');
    return;
  }

  console.log(`[queue-handler] Processing ${items.length} social items for org ${message.organizationId}`);

  const enrichment = await enrichSocialContent(env.AI, env.AI_GATEWAY_ID, items);

  const enrichedData = JSON.stringify({
    items,
    enrichment,
    confidence: enrichment.confidence,
    tags: [
      enrichment.sentiment.label,
      ...enrichment.topics.slice(0, 3),
    ].filter(Boolean),
    products: enrichment.entities
      .filter(e => e.type === 'product' || e.type === 'brand')
      .map(e => e.name),
  });

  const enrichedMessage: EnrichedInteractionMessage = {
    organizationId: message.organizationId,
    sourceType: 'social',
    sessionId: message.sessionId,
    data: enrichedData,
    summary: enrichment.summary || message.summary || '',
    timestamp: message.timestamp,
  };

  await env.INTERACTION_QUEUE.send(enrichedMessage);
  console.log(`[queue-handler] Enriched and dispatched social batch for org ${message.organizationId}`);
}
