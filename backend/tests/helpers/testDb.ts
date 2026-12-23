import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SOURCE_DB_PATH = path.resolve(__dirname, '../../prisma/dev.db');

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
  fs.copyFileSync(SOURCE_DB_PATH, tempDbPath);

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
