import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { getVietnamTodayIso } from '../utils/codeGen.js';
import { daysUntilSolarDate, parseIsoToLocalDate, solarDateForLunarInYear } from '../utils/lunar.js';
import { createBackup, listBackups } from './backup.service.js';
import { scanLongevityEvents } from './events.service.js';

const HOUR = 3600 * 1000;
const LONGEVITY_LEAD_DAYS = 30;

export async function runDueBackup(now = Date.now()): Promise<boolean> {
  const latest = (await listBackups()).find((file) => file.kind === 'auto');
  if (latest && now - Date.parse(latest.createdAt) < env.backupIntervalHours * HOUR) return false;
  await createBackup('auto');
  return true;
}

/** QĐ7: từ 30 ngày trước lễ mừng thọ đầu xuân (mùng 4 Tết), tự rà soát và tạo sự kiện cho mọi cây. */
export async function runDueLongevityScan(todayIso = getVietnamTodayIso()): Promise<number> {
  const today = parseIsoToLocalDate(todayIso);
  const year = [today.getFullYear(), today.getFullYear() + 1].find((candidate) => {
    const days = daysUntilSolarDate(solarDateForLunarInYear(4, 1, candidate), today);
    return days >= 0 && days <= LONGEVITY_LEAD_DAYS;
  });
  if (year === undefined) return 0;
  let created = 0;
  for (const { maCayGiaPha } of await prisma.cayGiaPha.findMany({ select: { maCayGiaPha: true } })) {
    created += (await scanLongevityEvents(maCayGiaPha, year, todayIso)).createdCount;
  }
  return created;
}

export function startScheduler(): () => void {
  const tick = async () => {
    for (const job of [runDueBackup, runDueLongevityScan]) {
      try {
        await job();
      } catch (err) {
        console.error(`[Scheduler] ${job.name}`, err);
      }
    }
  };
  void tick();
  const timer = setInterval(() => void tick(), HOUR);
  timer.unref();
  return () => clearInterval(timer);
}
