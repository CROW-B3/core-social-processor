export interface Environment {
  AI: Ai;
  AI_GATEWAY_ID: string;
  ENVIRONMENT: 'local' | 'dev' | 'prod';
  INTERACTION_QUEUE: Queue<EnrichedInteractionMessage>;
}

export interface RawSocialMessage {
  organizationId: string;
  sourceType: 'social';
  sessionId?: string;
  data: string;
  summary?: string;
  timestamp: number;
}

export interface CollectedItem {
  url: string;
  title: string;
  content: string;
  platform: string;
  author?: string;
  publishedAt?: string;
  source: 'search' | 'direct';
}

export interface SentimentResult {
  label: 'positive' | 'negative' | 'neutral' | 'mixed';
  score: number;
}

export interface EntityMention {
  name: string;
  type: 'brand' | 'product' | 'person' | 'organization' | 'location';
}

export interface EnrichmentResult {
  sentiment: SentimentResult;
  topics: string[];
  entities: EntityMention[];
  summary: string;
  confidence: number;
}

export interface EnrichedInteractionMessage {
  organizationId: string;
  sourceType: 'social';
  sessionId?: string;
  data: string;
  summary: string;
  timestamp: number;
}
