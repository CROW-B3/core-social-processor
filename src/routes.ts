import { createRoute, z } from '@hono/zod-openapi';

export const HealthRoute = createRoute({
  method: 'get',
  path: '/',
  responses: {
    200: {
      content: { 'application/json': { schema: z.object({ status: z.string(), service: z.string() }) } },
      description: 'Health check',
    },
  },
});

export const ManualProcessRoute = createRoute({
  method: 'post',
  path: '/api/v1/process',
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            organizationId: z.string(),
            items: z.array(z.object({
              url: z.string(),
              title: z.string(),
              content: z.string(),
              platform: z.string(),
              author: z.string().optional(),
              publishedAt: z.string().optional(),
              source: z.enum(['search', 'direct']),
            })),
          }),
        },
      },
    },
  },
  responses: {
    200: {
      content: { 'application/json': { schema: z.object({ success: z.boolean(), enrichment: z.any() }) } },
      description: 'Process result',
    },
  },
});
