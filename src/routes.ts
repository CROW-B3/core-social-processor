import { createRoute, z } from '@hono/zod-openapi';
import { HealthSchema, MetricsSchema, ProcessResultSchema, ErrorSchema } from './types';

export const HealthRoute = createRoute({
  method: 'get',
  path: '/health',
  responses: {
    200: {
      content: { 'application/json': { schema: HealthSchema } },
      description: 'Service health',
    },
  },
});

export const GetMetricsRoute = createRoute({
  method: 'get',
  path: '/api/v1/social/metrics/{orgId}',
  request: {
    params: z.object({
      orgId: z.string(),
    }),
    query: z.object({
      platform: z.string().optional(),
      date: z.string().optional(),
    }),
  },
  responses: {
    200: {
      content: { 'application/json': { schema: MetricsSchema } },
      description: 'Topic metrics for the organization',
    },
    500: {
      content: { 'application/json': { schema: ErrorSchema } },
      description: 'Error fetching metrics',
    },
  },
});

export const ProcessRoute = createRoute({
  method: 'post',
  path: '/api/v1/social/process',
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            orgId: z.string(),
            platform: z.enum(['instagram', 'twitter', 'reddit']),
            batchId: z.string(),
            posts: z.array(z.any()),
          }),
        },
      },
    },
  },
  responses: {
    200: {
      content: { 'application/json': { schema: ProcessResultSchema } },
      description: 'Processing result',
    },
    500: {
      content: { 'application/json': { schema: ErrorSchema } },
      description: 'Processing error',
    },
  },
});
