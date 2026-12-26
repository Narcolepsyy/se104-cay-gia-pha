import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './db/prisma.js';
import { startScheduler } from './services/scheduler.service.js';

const app = createApp();

const server = app.listen(env.port, '0.0.0.0', () => {
  console.log(`Gia Phả Việt Backend running at http://0.0.0.0:${env.port}/api`);
});

const stopScheduler = startScheduler();

async function shutdown(signal: string) {
  console.log(`Received ${signal}, closing server...`);
  stopScheduler();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
