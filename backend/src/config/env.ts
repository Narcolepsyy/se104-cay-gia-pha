import path from 'node:path';
import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databaseUrl: process.env.DATABASE_URL ?? 'file:./dev.db',
  jwtSecret: process.env.JWT_SECRET ?? 'se104-nhom16-cay-gia-pha-dev-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  backupDir: path.resolve(process.env.BACKUP_DIR ?? './backups'),
  backupIntervalHours: Math.max(1, Number(process.env.BACKUP_INTERVAL_HOURS) || 24),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
};
