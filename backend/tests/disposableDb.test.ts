import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  assertDisposableTestDatabase,
  DISPOSABLE_DB_ENV_FLAG,
} from './helpers/disposableDb.js';

test('assertDisposableTestDatabase fails closed without explicit flag', () => {
  assert.throws(
    () =>
      assertDisposableTestDatabase({
        DATABASE_URL: `file:${path.join(os.tmpdir(), 'qlcgp-test.db').replace(/\\/g, '/')}`,
      }),
    new RegExp(DISPOSABLE_DB_ENV_FLAG)
  );
});

test('assertDisposableTestDatabase fails closed when DATABASE_URL is missing or non-sqlite', () => {
  assert.throws(
    () => assertDisposableTestDatabase({ [DISPOSABLE_DB_ENV_FLAG]: '1' }),
    /DATABASE_URL is not set/
  );
  assert.throws(
    () =>
      assertDisposableTestDatabase({
        [DISPOSABLE_DB_ENV_FLAG]: '1',
        DATABASE_URL: 'postgresql://localhost:5432/app',
      }),
    /SQLite file:/
  );
});

test('assertDisposableTestDatabase refuses dev.db and unmarked database names', () => {
  assert.throws(
    () =>
      assertDisposableTestDatabase({
        [DISPOSABLE_DB_ENV_FLAG]: '1',
        DATABASE_URL: 'file:./dev.db',
      }),
    /non-disposable/
  );
  assert.throws(
    () =>
      assertDisposableTestDatabase({
        [DISPOSABLE_DB_ENV_FLAG]: '1',
        DATABASE_URL: 'file:./family-records.db',
      }),
    /marked with/
  );
});

test('assertDisposableTestDatabase accepts explicitly designated disposable test DB', () => {
  const tmpFile = path.join(os.tmpdir(), 'qlcgp-issue6-disposable.db');
  const resolved = assertDisposableTestDatabase({
    [DISPOSABLE_DB_ENV_FLAG]: '1',
    DATABASE_URL: `file:${tmpFile.replace(/\\/g, '/')}`,
  });
  assert.equal(path.resolve(resolved), path.resolve(tmpFile));
});
