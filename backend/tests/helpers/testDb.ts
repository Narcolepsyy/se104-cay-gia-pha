import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_DIR = path.resolve(__dirname, '../..');

/**
 * CSDL mẫu dựng từ migration và seed, dùng lại giữa các tệp test cho đến khi một trong hai thay đổi.
 * Nhờ vậy test không phụ thuộc vào dữ liệu đang có trong dev.db.
 */
function getSeededTemplate(): string {
  const migrationsDir = path.join(BACKEND_DIR, 'prisma/migrations');
  const sources = [
    ...fs.readdirSync(migrationsDir).sort().map((name) => path.join(migrationsDir, name, 'migration.sql')),
    path.join(BACKEND_DIR, 'prisma/seed.ts'),
  ].filter((file) => fs.existsSync(file));
  const hash = createHash('sha256');
  for (const file of sources) hash.update(fs.readFileSync(file));
  const template = path.join(os.tmpdir(), `qlcgp-template-${hash.digest('hex').slice(0, 16)}.db`);
  if (fs.existsSync(template)) return template;

  const building = `${template}.${process.pid}`;
  const env = { ...process.env, DATABASE_URL: `file:${building.replace(/\\/g, '/')}` };
  const run = (...args: string[]) => execFileSync(process.execPath, args, { cwd: BACKEND_DIR, env });
  run('node_modules/prisma/build/index.js', 'migrate', 'deploy');
  run('--import', 'tsx', 'prisma/seed.ts');
  fs.renameSync(building, template);
  return template;
}

export interface TestServerContext {
  baseUrl: string;
  dbPath: string;
  prisma: typeof import('../../src/db/prisma.js')['prisma'];
  close: () => Promise<void>;
}

export async function createIsolatedTestServer(suiteName: string): Promise<TestServerContext> {
  const uniqueName = `qlcgp-${suiteName}-${process.pid}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.db`;
  const tempDbPath = path.join(os.tmpdir(), uniqueName);
  fs.copyFileSync(getSeededTemplate(), tempDbPath);

  process.env.DATABASE_URL = `file:${tempDbPath}`;

  const { createApp } = await import('../../src/app.js');
  const { prisma } = await import('../../src/db/prisma.js');

  const app = createApp();
  let server!: ReturnType<ReturnType<typeof createApp>['listen']>;
  const baseUrl = await new Promise<string>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as AddressInfo;
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });

  const close = async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
    for (const suffix of ['', '-journal', '-shm', '-wal']) {
      try {
        fs.unlinkSync(`${tempDbPath}${suffix}`);
      } catch {
        // ignore if already removed
      }
    }
  };

  return { baseUrl, dbPath: tempDbPath, prisma, close };
}

export async function loginForToken(
  baseUrl: string,
  tenDangNhap: string,
  matKhau: string
): Promise<{ token: string; body: any; status: number }> {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tenDangNhap, matKhau }),
  });
  const body = (await res.json()) as any;
  return {
    token: body?.data?.token ?? '',
    body,
    status: res.status,
  };
}
