import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { openApiSpec } from './docs/openapi.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { achievementsRouter } from './routes/achievements.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { backupRouter } from './routes/backup.routes.js';
import { bootstrapRouter } from './routes/bootstrap.routes.js';
import { deathsRouter } from './routes/deaths.routes.js';
import { eventsRouter } from './routes/events.routes.js';
import { fundRouter } from './routes/fund.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { kinshipRouter } from './routes/kinship.routes.js';
import { membersRouter } from './routes/members.routes.js';
import { reportsRouter } from './routes/reports.routes.js';
import { settingsRouter } from './routes/settings.routes.js';
import { sharesRouter } from './routes/shares.routes.js';
import { treesRouter } from './routes/trees.routes.js';
import { sendOk } from './utils/response.js';
import './utils/zodMessages.js';

export function createApp() {
  const app = express();
  // Chỉ tin X-Forwarded-For do proxy nội bộ (nginx trong Docker) gắn vào
  app.set('trust proxy', 'loopback, linklocal, uniquelocal');

  const allowedOrigins = env.corsOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins.length <= 1 ? (allowedOrigins[0] ?? true) : allowedOrigins,
      credentials: true,
    })
  );
  app.use('/api', backupRouter);
  app.use(express.json({ limit: '2mb' }));

  app.get('/api', (_req, res) => {
    sendOk(res, 'Gia Phả Việt API v1 (SE104.R11 - Nhóm 16 UIT)', {
      version: '1.0.0',
      endpoints: {
        health: 'GET /api/health',
        openapi: 'GET /api/openapi.json',
        bootstrap: 'GET /api/bootstrap',
        backup: 'GET /api/backup/export | GET|POST /api/backups | POST /api/backups/:fileName/restore | POST /api/backup/restore',
        auth: 'POST /api/auth/register | POST /api/auth/login | POST /api/auth/guest | GET /api/auth/me | POST /api/auth/refresh | PUT /api/auth/change-password',
        accounts: 'GET|POST /api/accounts | GET|PUT|DELETE /api/accounts/:username | PATCH /api/accounts/:username/status',
        roles: 'GET|POST /api/roles | GET|PUT /api/roles/:id/permissions',
        trees: 'GET|POST /api/trees | GET|PUT|DELETE /api/trees/:treeId | GET /api/trees/:treeId/summary | GET /api/trees/:treeId/export',
        shares: 'GET /api/trees/public | GET|POST /api/trees/:treeId/shares | PUT|DELETE /api/trees/:treeId/shares/:username | PUT /api/trees/:treeId/me | POST /api/invitations/:treeId/accept | DELETE /api/invitations/:treeId',
        members: 'GET /api/trees/:treeId/members (BM3 search) | GET /api/trees/:treeId/members/all | POST /api/trees/:treeId/members | PUT|DELETE /api/members/:id',
        graph: 'GET /api/trees/:treeId/graph',
        deaths: 'GET|POST /api/trees/:treeId/deaths | PUT|DELETE /api/trees/:treeId/deaths/:id | GET /api/settings/death-catalogs',
        achievements: 'GET|POST /api/trees/:treeId/achievements | PUT|DELETE /api/trees/:treeId/achievements/:id | GET /api/settings/achievement-types',
        reports: 'GET /api/trees/:treeId/reports/demographics | GET /api/trees/:treeId/reports/achievements',
        settings: 'GET /api/settings | POST /api/settings/catalogs/:catalog | PUT|DELETE /api/settings/catalogs/:catalog/:id | GET|PUT /api/settings/params',
        fund: 'GET|POST /api/trees/:treeId/fund/receipts | DELETE /api/trees/:treeId/fund/receipts/:id | GET|POST /api/trees/:treeId/fund/disbursements | DELETE /api/trees/:treeId/fund/disbursements/:id | GET /api/trees/:treeId/fund/summary',
        events: 'GET|POST /api/trees/:treeId/events | PUT|DELETE /api/trees/:treeId/events/:eventId',
        eventsUpcoming: 'GET /api/trees/:treeId/events/upcoming | POST /api/trees/:treeId/events/scan-longevity',
        kinshipResolve: 'POST /api/trees/:treeId/kinship/resolve | GET /api/kinship/rules',
      },
    });
  });

  app.get('/api/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });

  app.use('/api', healthRouter);
  app.use('/api', authRouter);
  app.use('/api', bootstrapRouter);
  app.use('/api', sharesRouter);
  app.use('/api/trees', treesRouter);
  app.use('/api', membersRouter);
  app.use('/api', achievementsRouter);
  app.use('/api', deathsRouter);
  app.use('/api', reportsRouter);
  app.use('/api', settingsRouter);
  app.use('/api', fundRouter);
  app.use('/api', eventsRouter);
  app.use('/api', kinshipRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
