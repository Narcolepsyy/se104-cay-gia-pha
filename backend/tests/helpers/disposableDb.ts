import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DISPOSABLE_DB_ENV_FLAG = 'QLCGP_TEST_DB_DISPOSABLE';

const helperDir = path.dirname(fileURLToPath(import.meta.url));
const backendPrismaDir = path.resolve(helperDir, '..', '..', 'prisma');
const forbiddenBasenames = new Set(['dev.db', 'prod.db', 'production.db']);
const disposableNamePattern = /(?:^|[-_.])(test|disposable|tmp)(?:[-_.]|$)/i;

function normalizeForComparison(filePath: string): string {
  const resolved = path.resolve(filePath);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function isInsideDirectory(candidatePath: string, parentDir: string): boolean {
  const rel = path.relative(
    normalizeForComparison(parentDir),
    normalizeForComparison(candidatePath)
  );
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

export function resolveSqlitePathFromUrl(
  databaseUrl: string,
  baseDir: string = backendPrismaDir
): string {
  if (!databaseUrl.startsWith('file:')) {
    throw new Error(`DATABASE_URL must use SQLite file: protocol (got "${databaseUrl}").`);
  }
  const withoutQuery = databaseUrl.split('?')[0];
  let rawPath = withoutQuery.slice('file:'.length);
  if (rawPath.startsWith('///')) {
    rawPath = fileURLToPath(`file:${rawPath}`);
  } else if (rawPath.startsWith('//')) {
    rawPath = fileURLToPath(`file:${rawPath}`);
  }
  return path.isAbsolute(rawPath) ? path.resolve(rawPath) : path.resolve(baseDir, rawPath);
}

/**
 * Fails closed unless integration tests are explicitly pointed at a disposable SQLite test database.
 * Requires both `QLCGP_TEST_DB_DISPOSABLE=1` and a `file:` `DATABASE_URL` that is not a user/prod DB.
 */
export function assertDisposableTestDatabase(env: NodeJS.ProcessEnv = process.env): string {
  if (env[DISPOSABLE_DB_ENV_FLAG] !== '1') {
    throw new Error(
      `Refusing to run DB integration tests without ${DISPOSABLE_DB_ENV_FLAG}=1. ` +
        `Point DATABASE_URL at a newly created disposable SQLite test database and set ${DISPOSABLE_DB_ENV_FLAG}=1.`
    );
  }

  const databaseUrl = env.DATABASE_URL?.trim() ?? '';
  if (!databaseUrl) {
    throw new Error(
      `Refusing to run DB integration tests: DATABASE_URL is not set. ` +
        `Point DATABASE_URL at a disposable SQLite file (file:...).`
    );
  }

  const resolvedPath = resolveSqlitePathFromUrl(databaseUrl);
  const basename = path.basename(resolvedPath).toLowerCase();
  const defaultDevDbPath = path.resolve(backendPrismaDir, 'dev.db');

  if (
    forbiddenBasenames.has(basename) ||
    normalizeForComparison(resolvedPath) === normalizeForComparison(defaultDevDbPath)
  ) {
    throw new Error(
      `Refusing to run DB integration tests against non-disposable database "${resolvedPath}".`
    );
  }

  const inTmpDir = isInsideDirectory(resolvedPath, os.tmpdir());
  if (!inTmpDir && !disposableNamePattern.test(basename)) {
    throw new Error(
      `Refusing to run DB integration tests against database "${resolvedPath}": ` +
        `use a file under os.tmpdir() or a filename marked with "test", "disposable", or "tmp".`
    );
  }

  return resolvedPath;
}
