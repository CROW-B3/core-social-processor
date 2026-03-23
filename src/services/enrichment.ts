import type { CollectedItem, EnrichmentResult } from '../types';

const AI_MODEL = '@cf/meta/llama-3.1-8b-instruct-fp8';

export async function enrichSocialContent(
  ai: Ai,
  gatewayId: string,
  items: CollectedItem[]
): Promise<EnrichmentResult> {
  const contentText = items
    .map((item, i) => `[${i + 1}] "${item.title}" (${item.platform}): ${item.content?.substring(0, 800) || 'No content'}`)
    .join('\n\n');

  const prompt = `Analyze the following social media content. Respond ONLY with valid JSON, no other text.

Content:
${contentText}

Respond with this exact JSON structure:
{
  "sentiment": { "label": "positive|negative|neutral|mixed", "score": 0.85 },
  "topics": ["topic1", "topic2", "topic3"],
  "entities": [{ "name": "EntityName", "type": "brand|product|person|organization|location" }],
  "summary": "2-3 sentence summary of the overall content and its implications"
}`;

  try {
    const response = await ai.run(AI_MODEL, {
      messages: [
        { role: 'system', content: 'You are a social media analyst. Respond ONLY with valid JSON.' },
        { role: 'user', content: prompt },
      ],
      max_tokens: 1024,
    }, {
      gateway: { id: gatewayId, skipCache: false },
    }) as { response?: string };

    const text = response?.response || '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      console.warn('[enrichment] No JSON found in AI response, using fallback');
      return buildFallback(items);
    }

    const parsed = JSON.parse(jsonMatch[0]) as Partial<EnrichmentResult>;

    return {
      sentiment: {
        label: parsed.sentiment?.label || 'neutral',
        score: typeof parsed.sentiment?.score === 'number' ? parsed.sentiment.score : 0.5,
      },
      topics: Array.isArray(parsed.topics) ? parsed.topics.slice(0, 10) : [],
      entities: Array.isArray(parsed.entities)
        ? parsed.entities.filter(e => e.name && e.type).slice(0, 20)
        : [],
      summary: typeof parsed.summary === 'string' ? parsed.summary : '',
      confidence: 0.8,
    };
  } catch (err) {
    console.error('[enrichment] AI enrichment failed:', err);
    return buildFallback(items);
  }
}

function buildFallback(items: CollectedItem[]): EnrichmentResult {
  return {
    sentiment: { label: 'neutral', score: 0.5 },
    topics: [],
    entities: [],
    summary: items.map(i => i.title).filter(Boolean).join('; ').substring(0, 500) || 'Social content batch',
    confidence: 0.1,
  };
}
