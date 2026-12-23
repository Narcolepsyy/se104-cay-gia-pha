#!/bin/sh
set -e

npx prisma migrate deploy

ROW_COUNT=$(node --input-type=module -e "
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
try {
  const count = await prisma.cayGiaPha.count();
  console.log(count);
} finally {
  await prisma.\$disconnect();
}
")

if [ "$ROW_COUNT" = "0" ]; then
  echo "Database is empty — seeding 23-table initial dataset..."
  node dist/prisma/seed.js
else
  echo "Database already initialized ($ROW_COUNT trees) — skipping seed."
fi

if [ "$#" -gt 0 ]; then
  exec "$@"
fi
