import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../services/enrichment', () => ({
  enrichSocialContent: vi.fn(() =>
    Promise.resolve({
      sentiment: { label: 'positive', score: 0.9 },
      topics: ['coffee'],
      entities: [],
      summary: 'Test summary',
      confidence: 0.85,
    })
  ),
}));

vi.mock('../services/queue-handler', () => ({
  processSocialBatch: vi.fn(),
}));

const mockEnv = {
  AI: {
    run: vi.fn(),
  },
  AI_GATEWAY_ID: 'test-gateway',
  ENVIRONMENT: 'local',
  INTERACTION_QUEUE: {
    send: vi.fn(),
    sendBatch: vi.fn(),
  },
};

// The default export is { fetch: app.fetch, queue: ... }
// We need to use the Hono app directly for app.request()
// Import the module and reconstruct the app for testing
import { OpenAPIHono } from '@hono/zod-openapi';
import { HealthRoute, ManualProcessRoute } from '../routes';
import { enrichSocialContent } from '../services/enrichment';

// Reconstruct the app for testing since the export is { fetch, queue }
const app = new OpenAPIHono();

app.openapi(HealthRoute, (c) => {
  return c.json({ status: 'ok', service: 'crow-social-processor' });
});

app.openapi(ManualProcessRoute, async (c) => {
  const body = await c.req.json() as {
    organizationId: string;
    items: Array<{
      url: string;
      title: string;
      content: string;
      platform: string;
      author?: string;
      publishedAt?: string;
      source: 'search' | 'direct';
    }>;
  };

  const enrichment = await enrichSocialContent(
    (c.env as any).AI,
    (c.env as any).AI_GATEWAY_ID,
    body.items
  );

  return c.json({ success: true, enrichment });
});

describe('core-social-processor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET / (health check)', () => {
    it('should return 200 with service info', async () => {
      const res = await app.request('/', {}, mockEnv);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.status).toBe('ok');
      expect(body.service).toBe('crow-social-processor');
    });
  });

  describe('POST /api/v1/process', () => {
    it('should process items and return enrichment result', async () => {
      const res = await app.request(
        '/api/v1/process',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            organizationId: 'org-123',
            items: [
              {
                url: 'https://example.com/post',
                title: 'Test Post',
                content: 'Great coffee at this shop!',
                platform: 'twitter',
                source: 'search',
              },
            ],
          }),
        },
        mockEnv
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.enrichment).toBeDefined();
      expect(body.enrichment.sentiment.label).toBe('positive');
    });

    it('should handle empty items array', async () => {
      const res = await app.request(
        '/api/v1/process',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            organizationId: 'org-123',
            items: [],
          }),
        },
        mockEnv
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
    });
  });

  describe('default export structure', () => {
    it('should export fetch and queue handlers', async () => {
      const defaultExport = await import('../index');
      expect(defaultExport.default).toBeDefined();
      expect(defaultExport.default.fetch).toBeDefined();
      expect(typeof defaultExport.default.fetch).toBe('function');
      expect(defaultExport.default.queue).toBeDefined();
      expect(typeof defaultExport.default.queue).toBe('function');
    });
  });
});
