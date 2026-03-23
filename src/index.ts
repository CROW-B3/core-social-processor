import type { Environment, RawSocialMessage } from './types';
import { OpenAPIHono } from '@hono/zod-openapi';
import { logger } from 'hono/logger';
import { HealthRoute, ManualProcessRoute } from './routes';
import { processSocialBatch } from './services/queue-handler';
import { enrichSocialContent } from './services/enrichment';

const app = new OpenAPIHono<{ Bindings: Environment }>();
app.use(logger());

app.openapi(HealthRoute, c => {
  return c.json({ status: 'ok', service: 'crow-social-processor' });
});

app.openapi(ManualProcessRoute, async c => {
  const body = await c.req.json() as { organizationId: string; items: Array<{ url: string; title: string; content: string; platform: string; author?: string; publishedAt?: string; source: 'search' | 'direct' }> };

  const enrichment = await enrichSocialContent(c.env.AI, c.env.AI_GATEWAY_ID, body.items);

  return c.json({ success: true, enrichment });
});

app.doc('/docs', {
  openapi: '3.0.0',
  info: { version: '1.0.0', title: 'CROW Social Processor' },
});

export default {
  fetch: app.fetch,
  async queue(batch: MessageBatch<RawSocialMessage>, env: Environment): Promise<void> {
    for (const msg of batch.messages) {
      try {
        await processSocialBatch(msg.body, env);
        msg.ack();
      } catch (err) {
        console.error('[social-processor] Failed to process message:', err);
        msg.retry();
      }
    }
  },
};
