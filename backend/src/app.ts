import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { openApiSpec } from './docs/openapi.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.routes.js';
import { membersRouter } from './routes/members.routes.js';
import { sendOk } from './utils/response.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.corsOrigin, credentials: true }));
  app.use(express.json({ limit: '2mb' }));

  app.get('/api', (_req, res) => {
    sendOk(res, 'Gia Phả Việt API v1 (SE104.R11 - Nhóm 16 UIT)', {
      version: '1.0.0',
      endpoints: {
        health: 'GET /api/health',
        openapi: 'GET /api/openapi.json',
        listMembers: 'GET /api/trees/:treeId/members',
        treeGraph: 'GET /api/trees/:treeId/graph',
        createMember: 'POST /api/trees/:treeId/members',
        updateMember: 'PUT /api/members/:id',
        deleteMember: 'DELETE /api/members/:id',
        demographicsReport: 'GET /api/trees/:treeId/reports/demographics',
        achievementsReport: 'GET /api/trees/:treeId/reports/achievements',
        settings: 'GET /api/settings',
        fundSummary: 'GET /api/trees/:treeId/fund/summary',
      },
    });
  });

  app.get('/api/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });

  app.use('/api', healthRouter);
  app.use('/api', membersRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
